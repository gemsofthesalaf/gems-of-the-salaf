// Database permissions, checked in a private in-memory copy built from the real migrations (with the same
// default grants Supabase gives the public "anon" and "authenticated" roles). Nothing else is touched.
// Checks: row-level security on every table, which tables and functions the public roles can use, and
// what the public role can actually see and change.  Usage: node scripts/harness-db-permissions.mjs
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { unaccent } from '@electric-sql/pglite/contrib/unaccent'
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { sampleSeedSql } from './harness-seed.mjs'

const results = []
const check = (name, ok, detail = '') => { results.push({ area: 'database', name, ok: !!ok, detail: String(detail).slice(0, 300) }); if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${ok ? '' : detail}`) }

const db = new PGlite({ extensions: { pg_trgm, unaccent } })
await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
  GRANT USAGE ON SCHEMA public TO anon,authenticated,service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon,authenticated,service_role;`)
for (const f of readdirSync('supabase/migrations').filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(resolve('supabase/migrations', f), 'utf8'))
await db.query("INSERT INTO admins(email,password_hash) VALUES('perm@example.test','$2b$12$abcdefghijklmnopqrstuv')")
await db.exec(sampleSeedSql())

// Tables the public may read (published content only) vs. tables that must be closed entirely.
const publicRead = ['scholars', 'sources', 'translators', 'categories', 'tags', 'quote_categories', 'quote_tags', 'quotes', 'quote_slug_history']
const closed = ['admins', 'login_attempts', 'audit_log']
const tables = (await db.query("SELECT c.relname AS name, c.relrowsecurity AS rls FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' ORDER BY 1")).rows
for (const t of tables) {
  check(`row-level security is on for ${t.name}`, t.rls)
  if (!publicRead.includes(t.name) && !closed.includes(t.name)) check(`${t.name} is a known table (classify it in this script)`, false, 'new table: decide if the public may read it')
}

const as = async (role, sql, params = []) => {
  await db.exec('BEGIN'); try { await db.exec(`SET LOCAL ROLE ${role}`); const r = await db.query(sql, params); await db.exec('ROLLBACK'); return { ok: true, rows: r.rows, count: r.affectedRows ?? r.rows.length } }
  catch (e) { await db.exec('ROLLBACK'); return { ok: false, error: e.message } }
}
for (const role of ['anon', 'authenticated']) {
  for (const t of closed) {
    const r = await as(role, `SELECT * FROM public.${t} LIMIT 5`)
    check(`${role} cannot read ${t}`, !r.ok || r.rows.length === 0, r.ok ? `${r.rows.length} rows` : r.error)
  }
  for (const t of tables.map((x) => x.name)) {
    const ins = await as(role, `INSERT INTO public.${t} DEFAULT VALUES`)
    check(`${role} cannot add rows to ${t}`, !ins.ok, ins.ok ? 'insert allowed' : '')
    const upd = await as(role, `UPDATE public.${t} SET ${t === 'quote_categories' || t === 'quote_tags' ? 'quote_id=quote_id' : t === 'login_attempts' ? 'attempts=attempts' : 'id=id'}`)
    check(`${role} cannot change ${t}`, !upd.ok || upd.count === 0, upd.ok ? `${upd.count} rows changed` : '')
    const del = await as(role, `DELETE FROM public.${t}`)
    check(`${role} cannot delete from ${t}`, !del.ok || del.count === 0, del.ok ? `${del.count} rows deleted` : '')
  }
  const drafts = await as(role, "SELECT slug FROM public.quotes WHERE status <> 'published'")
  check(`${role} cannot see draft or archived quotes`, !drafts.ok || drafts.rows.length === 0, drafts.ok ? drafts.rows.map((r) => r.slug).join(',') : '')
  const hist = await as(role, "SELECT h.* FROM public.quote_slug_history h JOIN public.quotes q ON q.id=h.quote_id WHERE q.status <> 'published'")
  check(`${role} cannot see old links of unpublished quotes`, !hist.ok || hist.rows.length === 0)
}

// Functions: only the public read functions may be run by anon/authenticated.
const publicFns = new Set(['search_published_quotes', 'get_public_directory', 'resolve_old_quote_slug']) // resolve_old_quote_slug only returns links of published sayings
const fns = (await db.query(`SELECT p.proname AS name, p.oid::regprocedure::text AS sig, p.prosecdef AS definer,
  has_function_privilege('anon', p.oid, 'EXECUTE') AS anon, has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth,
  coalesce(array_to_string(p.proconfig, ','), '') AS config
  FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f'
  AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid=p.oid AND d.deptype='e') ORDER BY 1`)).rows
for (const f of fns) {
  if (publicFns.has(f.name)) continue
  if (f.definer) {
    check(`public roles cannot run ${f.sig}`, !f.anon && !f.auth, `anon=${f.anon} authenticated=${f.auth}`)
    check(`${f.name} pins search_path (security definer)`, /search_path/.test(f.config), f.config || 'no search_path')
  } else if (f.anon || f.auth) {
    // Plain (invoker) functions run with the caller's rights; only trigger helpers are expected here.
    const trig = (await db.query("SELECT 1 FROM pg_trigger t WHERE t.tgfoid = $1::regprocedure", [f.sig])).rows.length > 0
    check(`${f.sig} is harmless to expose (trigger helper)`, trig || /^(set_updated_at|update_updated_at|normalize|slugify|unaccent|escape_search_pattern)/.test(f.name), `invoker function runnable by public`)
  }
}
for (const name of publicFns) {
  const f = fns.find((x) => x.name === name)
  if (f?.definer) check(`${name} pins search_path`, /search_path/.test(f.config), f.config)
}
const search = await as('anon', "SELECT * FROM public.search_published_quotes('Draft placeholder', NULL, NULL, NULL, NULL, NULL, NULL, 50, 0)")
check('public search never returns drafts', !search.ok || !JSON.stringify(search.rows).includes('Draft placeholder'), search.ok ? '' : `search not callable by anon: ${search.error}`)

mkdirSync('.harness/report', { recursive: true })
writeFileSync('.harness/report/db-permissions.json', JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
console.log(`\ndatabase permissions: ${results.length - failed.length} passed, ${failed.length} failed`)
process.exitCode = failed.length ? 1 : 0
