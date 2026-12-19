// One command for every check on the site. Starts the local test database and a production build when they
// are not already running, runs each check, saves each one's full log, and writes a summary.
//   npm run harness:all            everything (about 30-40 minutes)
//   npm run harness:all -- --quick skips the slow visual sweeps (sizes, hover hints, reading settings)
//   npm run harness:all -- --only security,crawl
// Logs and summary: .harness/report/<date-time>/ (summary.md, one .log per check, JSON details where available)
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync } from 'node:fs'
import { join } from 'node:path'

const args = process.argv.slice(2)
const quick = args.includes('--quick')
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
const dir = join('.harness', 'report', stamp); mkdirSync(dir, { recursive: true })
const pw = (readFileSync('scripts/audit-stack.mjs', 'utf8').match(/'audit@example\.test', await bcrypt\.hash\('([^']+)'/) || [])[1]
const env = { ...process.env, AUDIT_PW: pw, MSYS_NO_PATHCONV: '1', FORCE_COLOR: '0' }
const npx = process.platform === 'win32' ? 'npx.cmd' : 'npx'

const steps = [
  // [name, what it covers, command, args, needs the running site, slow]
  ['types', 'TypeScript compiles with no errors', npx, ['tsc', '--noEmit'], false, false],
  ['lint', 'ESLint: code rules and React hooks', npx, ['eslint', 'src', 'scripts', '--max-warnings=0'], false, false],
  ['unit', 'Unit tests (validation, search, auth helpers, data)', npx, ['vitest', 'run'], false, false],
  ['deps', 'Known vulnerabilities in production dependencies', process.platform === 'win32' ? 'npm.cmd' : 'npm', ['audit', '--omit=dev', '--audit-level=high'], false, false],
  ['db-permissions', 'Row-level security, table and function permissions for the public roles', 'node', ['scripts/harness-db-permissions.mjs'], false, false],
  ['security', 'Headers, admin lock, server-action forgery, sign-in throttle and redirects, injection, drafts, secrets, cookies, sign-out', 'node', ['scripts/harness-security.mjs'], true, false],
  ['crawl', 'Every page reachable by links: status, errors, failed requests, SEO tags, accessibility (light and dark)', 'node', ['scripts/harness-crawl.mjs'], true, false],
  ['interact', 'Main visitor flows: search, filters, copy, share image, save, theme, suggestions', 'node', ['scripts/harness-interact.mjs'], true, false],
  ['controls', 'Remaining buttons and menus, keyboard use', 'node', ['scripts/harness-controls.mjs'], true, false],
  ['mobile', 'Real phone profiles: tap sizes, tiny text, sideways scroll, bars covering content', 'node', ['scripts/harness-mobile.mjs'], true, false],
  ['reading', 'Every reading-settings option on every kind of page, desktop and phone', 'node', ['scripts/harness-reading.mjs'], true, true],
  ['tooltips', 'Every hover hint: shows, right text, on screen, hides; keyboard and touch', 'node', ['scripts/harness-tooltips.mjs'], true, true],
  ['sizes', '25 pages at 13 screen sizes: overlap, cut-off text, small targets, line length', 'node', ['scripts/harness-sizes.mjs'], true, true],
].filter(([name, , , , , slow]) => (only ? only.includes(name) : !(quick && slow)))

const up = async (url) => { try { const r = await fetch(url); return r.status < 500 } catch { return false } }
const wait = async (url, secs) => { for (let i = 0; i < secs; i++) { if (await up(url)) return true; await new Promise((r) => setTimeout(r, 1000)) } return false }
const started = []
const summary = []
function start(cmd, a, log) {
  const p = spawn(cmd, a, { env, shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] })
  const chunks = []; p.stdout.on('data', (d) => chunks.push(d)); p.stderr.on('data', (d) => chunks.push(d))
  p.on('exit', () => writeFileSync(join(dir, log), Buffer.concat(chunks)))
  started.push(p); return p
}
if (steps.some((s) => s[4])) {
  if (!(await up('http://127.0.0.1:55434/rest/v1/'))) { console.log('starting the local test database…'); start('node', ['scripts/audit-stack.mjs'], '_database.log'); if (!(await wait('http://127.0.0.1:55434/rest/v1/', 90))) { console.error('test database did not start'); process.exit(2) } }
  if (args.includes('--build') && (await up('http://127.0.0.1:3100/'))) { console.error('--build: a site is already running on :3100 (an older build). Stop it first, then run again.'); process.exit(2) }
  if (!(await up('http://127.0.0.1:3100/'))) {
    if (!existsSync('.next/BUILD_ID') || args.includes('--build')) { console.log('building the site…'); await run(['build', 'Production build', 'node', ['scripts/audit-next.mjs', 'build']]) }
    console.log('starting the site on :3100…'); start('node', ['scripts/audit-next.mjs', 'start'], '_server.log')
    if (!(await wait('http://127.0.0.1:3100/', 90))) { console.error('site did not start'); process.exit(2) }
  }
}

async function run([name, what, cmd, a]) {
  const t0 = Date.now(); process.stdout.write(`${name.padEnd(15)} `)
  const code = await new Promise((resolve) => {
    const p = spawn(cmd, a, { env, shell: process.platform === 'win32', stdio: ['ignore', 'pipe', 'pipe'] })
    const chunks = []; p.stdout.on('data', (d) => chunks.push(d)); p.stderr.on('data', (d) => chunks.push(d))
    p.on('exit', (c) => { writeFileSync(join(dir, `${name}.log`), Buffer.concat(chunks)); resolve(c ?? 1) })
  })
  const log = readFileSync(join(dir, `${name}.log`), 'utf8')
  const line = log.split(/\r?\n/).reverse().find((l) => /passed|failed|clean|problems|Tests |found \d+ vuln|vulnerabilit|error|✓|warning/i.test(l)) || ''
  const fails = log.split(/\r?\n/).filter((l) => /^FAIL\b|^\s*FAIL\s|✗|error TS|\d+:\d+\s+error/.test(l)).slice(0, 25)
  const secs = Math.round((Date.now() - t0) / 1000)
  summary.push({ name, what, ok: code === 0, secs, line: line.trim(), fails })
  console.log(`${code === 0 ? 'PASS' : 'FAIL'}  ${secs}s  ${line.trim().slice(0, 90)}`)
  return code
}
for (const s of steps) await run(s)
for (const f of ['security.json', 'db-permissions.json', 'crawl.json']) if (existsSync(join('.harness/report', f))) copyFileSync(join('.harness/report', f), join(dir, f))

const bad = summary.filter((s) => !s.ok)
const md = [`# Site check — ${stamp.replace('T', ' ')}`, '', `**${summary.length - bad.length} of ${summary.length} checks passed.**${quick ? ' (quick run: slow visual sweeps skipped)' : ''}`, '',
  '| Check | Result | Time | Covers | Last line |', '|---|---|---|---|---|',
  ...summary.map((s) => `| ${s.name} | ${s.ok ? 'PASS' : '**FAIL**'} | ${s.secs}s | ${s.what} | ${s.line.replace(/\|/g, '/').slice(0, 120)} |`), '',
  ...(bad.length ? ['## Failures', '', ...bad.flatMap((s) => [`### ${s.name}`, '', ...(s.fails.length ? s.fails.map((f) => `- ${f.replace(/\s+/g, ' ').slice(0, 300)}`) : ['- see the log']), `- full log: \`${s.name}.log\``, ''])] : ['Nothing failed.']),
].join('\n')
writeFileSync(join(dir, 'summary.md'), md)
console.log(`\n${summary.length - bad.length}/${summary.length} checks passed. Report: ${join(dir, 'summary.md')}`)
// Stop what we started, including child processes (on Windows, kill() alone only ends the wrapper shell).
for (const p of started) { if (process.platform === 'win32') spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { stdio: 'ignore' }); else p.kill() }
process.exitCode = bad.length ? 1 : 0
