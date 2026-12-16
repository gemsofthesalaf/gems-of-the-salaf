// Coverage inventory derived from the code itself, so checks never depend on memory.
// Lists every route, server action, client component with handlers, form, DB object and env var,
// and marks which automated harness check covers it. Anything with no coverage is a gap.
// Usage: node scripts/harness-inventory.mjs  -> .harness/audit/inventory.md
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const root = process.cwd()
const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out); else out.push(p)
  }
  return out
}
const rel = (p) => relative(root, p).split(sep).join('/')
const read = (p) => readFileSync(p, 'utf8')
const harness = ['scripts/harness-views.mjs', 'scripts/harness-interact.mjs', 'scripts/harness-mobile.mjs', 'scripts/harness-shots.mjs']
  .map((f) => { try { return read(join(root, f)) } catch { return '' } }).join('\n')
const unitTests = walk(join(root, 'tests')).filter((f) => /\.test\.tsx?$/.test(f)).map(read).join('\n')

// Routes
const appDir = join(root, 'src', 'app')
const routes = walk(appDir).filter((f) => /[\\/](page|route)\.tsx?$/.test(f)).map((f) => {
  const segs = rel(f).replace('src/app/', '').split('/').slice(0, -1)
  const path = '/' + segs.filter((s) => !s.startsWith('(')).join('/')
  const kind = f.endsWith('route.ts') ? 'API/route' : 'page'
  const probe = path.replace(/\[slug\]/g, '').replace(/\[ref\]/g, '').replace(/\[\.\.\.nextauth\]/, '').replace(/\[id\]/, '')
  const covered = path === '/' ? /\['home', '\/'\]/.test(harness) : harness.includes(`'${probe.replace(/\/$/, '')}`) || harness.includes(`${probe.replace(/\/$/, '')}'`)
  return { path, kind, file: rel(f), covered: covered || unitTests.includes(path) }
}).sort((a, b) => a.path.localeCompare(b.path))

// Server actions
const actions = walk(join(root, 'src')).filter((f) => /\.tsx?$/.test(f) && /^['"]use server['"]/m.test(read(f))).flatMap((f) =>
  [...read(f).matchAll(/export async function (\w+)/g)].map((m) => ({ name: m[1], file: rel(f), covered: unitTests.includes(m[1]) || harness.includes(m[1]) })))

// Client components and their handlers
const clients = walk(join(root, 'src')).filter((f) => /\.tsx$/.test(f) && /^['"]use client['"]/m.test(read(f))).map((f) => {
  const src = read(f)
  const handlers = (src.match(/on(Click|Submit|Change|KeyDown|Focus|PointerDown|MouseDown|MouseEnter)=/g) || []).length
  const labels = [...src.matchAll(/aria-label=["{`]([^"}`]+)/g)].map((m) => m[1]).slice(0, 8)
  const name = rel(f).split('/').pop().replace('.tsx', '')
  const covered = unitTests.includes(name) || labels.some((l) => harness.includes(l.replace(/\{.*$/, '').trim()))
  return { file: rel(f), handlers, labels, covered }
})

// Forms
const forms = walk(join(root, 'src')).filter((f) => /\.tsx$/.test(f)).flatMap((f) => {
  const src = read(f); return (src.match(/<form\b[^>]*>/g) || []).map((tag) => ({ file: rel(f), tag: tag.slice(0, 90) }))
})

// Database objects
const migrations = readdirSync(join(root, 'supabase', 'migrations')).filter((f) => f.endsWith('.sql')).sort()
const db = { tables: new Set(), policies: [], functions: [], definer: [], grants: [] }
for (const m of migrations) {
  const sql = read(join(root, 'supabase', 'migrations', m))
  for (const t of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?public\.(\w+)/gi)) db.tables.add(t[1])
  for (const p of sql.matchAll(/CREATE POLICY "?([^"\n]+?)"? ON public\.(\w+)/gi)) db.policies.push(`${p[2]}: ${p[1]} (${m})`)
  for (const fn of sql.matchAll(/CREATE OR REPLACE FUNCTION public\.(\w+)\s*\(([\s\S]*?)\)\s*RETURNS[\s\S]*?(\$\$|\$[a-z]*\$)/gi)) {
    const body = sql.slice(fn.index, fn.index + 1500)
    db.functions.push(`${fn[1]} (${m})`)
    if (/SECURITY DEFINER/i.test(body.split('$$')[0])) db.definer.push(`${fn[1]} (${m})${/SET search_path/i.test(body.split('$$')[0]) ? '' : '  ⚠ no search_path'}`)
  }
  for (const g of sql.matchAll(/^GRANT[^;]+;/gim)) db.grants.push(`${g[0].replace(/\s+/g, ' ').slice(0, 140)} (${m})`)
}

// Environment variables
const envs = new Set()
for (const f of walk(join(root, 'src')).filter((x) => /\.tsx?$/.test(x))) for (const m of read(f).matchAll(/process\.env\.([A-Z0-9_]+)/g)) envs.add(m[1])

const check = (b) => (b ? '✅' : '⬜')
const lines = []
lines.push('# Coverage inventory (generated from code)', '', `Generated ${new Date().toISOString()}. ✅ = an automated harness check or unit test references it; ⬜ = no automated check yet (must be covered by a review or a new check).`, '')
lines.push(`## Routes (${routes.length})`, '', '| | Path | Kind | File |', '|---|---|---|---|', ...routes.map((r) => `| ${check(r.covered)} | \`${r.path}\` | ${r.kind} | ${r.file} |`), '')
lines.push(`## Server actions (${actions.length})`, '', '| | Action | File |', '|---|---|---|', ...actions.map((a) => `| ${check(a.covered)} | \`${a.name}\` | ${a.file} |`), '')
lines.push(`## Client components with handlers (${clients.filter((c) => c.handlers).length})`, '', '| | Component | Handlers | Labels |', '|---|---|---|---|', ...clients.filter((c) => c.handlers).map((c) => `| ${check(c.covered)} | ${c.file} | ${c.handlers} | ${c.labels.join(', ')} |`), '')
lines.push(`## Forms (${forms.length})`, '', ...forms.map((f) => `- ${f.file}: \`${f.tag}\``), '')
lines.push(`## Database`, '', `Tables (${db.tables.size}): ${[...db.tables].join(', ')}`, '', `Policies (${db.policies.length}):`, ...db.policies.map((p) => `- ${p}`), '', `Functions (${db.functions.length}):`, ...db.functions.map((f) => `- ${f}`), '', `SECURITY DEFINER (${db.definer.length}):`, ...db.definer.map((f) => `- ${f}`), '', `Grants (${db.grants.length}):`, ...db.grants.map((g) => `- ${g}`), '')
lines.push(`## Environment variables used (${envs.size})`, '', ...[...envs].sort().map((e) => `- ${e}`), '')
const gaps = [...routes.filter((r) => !r.covered).map((r) => `route ${r.path}`), ...actions.filter((a) => !a.covered).map((a) => `action ${a.name}`), ...clients.filter((c) => c.handlers && !c.covered).map((c) => `component ${c.file}`)]
lines.push(`## Gaps without an automated check (${gaps.length})`, '', ...gaps.map((g) => `- ⬜ ${g}`))
mkdirSync(join(root, '.harness', 'audit'), { recursive: true })
writeFileSync(join(root, '.harness', 'audit', 'inventory.md'), lines.join('\n'))
console.log(`routes ${routes.length} (${routes.filter((r) => r.covered).length} covered), actions ${actions.length} (${actions.filter((a) => a.covered).length} covered), interactive components ${clients.filter((c) => c.handlers).length} (${clients.filter((c) => c.handlers && c.covered).length} covered), forms ${forms.length}, tables ${db.tables.size}, policies ${db.policies.length}, functions ${db.functions.length}, definer ${db.definer.length}, env ${envs.size}, GAPS ${gaps.length}`)
