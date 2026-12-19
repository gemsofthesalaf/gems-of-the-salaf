// Security checks against the local harness (production build on :3100, test database on :55434).
// Covers: response headers, admin lock-down, server-action replay and cross-site forgery, database
// permissions for the public key, login throttling, open redirects, script injection (URL and stored),
// drafts leaking, secrets in browser code, session cookies and sign-out revocation, bad input handling.
// Usage: AUDIT_PW=... node scripts/harness-security.mjs   -> .harness/report/security.json
import { chromium } from '@playwright/test'
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { auditEnv, auditSecret } from './audit-env.mjs'

const base = 'http://127.0.0.1:3100'
const rest = 'http://127.0.0.1:55434/rest/v1'
const SERVICE = auditEnv.SUPABASE_SERVICE_ROLE_KEY
const PW = process.env.AUDIT_PW
const EMAIL = 'audit@example.test'
const results = []
const check = (area, name, ok, detail = '') => { results.push({ area, name, ok: !!ok, detail: String(detail).slice(0, 300) }); if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'}  [${area}] ${name} ${ok ? '' : detail}`) }
const http = (path, opts = {}) => fetch(path.startsWith('http') ? path : base + path, { redirect: 'manual', ...opts })
const db = (path, key = SERVICE, opts = {}) => fetch(rest + path, { ...opts, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Prefer: 'return=representation', ...(opts.headers || {}) } })
const text = async (r) => { try { return await r.text() } catch { return '' } }

// ---------- 1. Response headers ----------
for (const path of ['/', '/quotes', '/quotes/sample-quote-1', '/admin/login', '/api/suggest?q=sample', '/no-such-page']) {
  const r = await http(path); const h = r.headers
  const csp = h.get('content-security-policy') || ''
  check('headers', `${path}: Content-Security-Policy present`, csp.includes("default-src"), csp)
  check('headers', `${path}: CSP blocks framing (frame-ancestors 'none')`, /frame-ancestors 'none'/.test(csp) || h.get('x-frame-options') === 'DENY', csp)
  check('headers', `${path}: CSP blocks plugins (object-src 'none')`, /object-src 'none'/.test(csp), csp)
  check('headers', `${path}: CSP pins base-uri`, /base-uri 'self'|base-uri 'none'/.test(csp), csp)
  check('headers', `${path}: no 'unsafe-eval' in production`, !/unsafe-eval/.test(csp), csp)
  check('headers', `${path}: HSTS`, /max-age=\d{7,}/.test(h.get('strict-transport-security') || ''), h.get('strict-transport-security'))
  check('headers', `${path}: X-Content-Type-Options nosniff`, h.get('x-content-type-options') === 'nosniff')
  check('headers', `${path}: Referrer-Policy set`, !!h.get('referrer-policy'), h.get('referrer-policy'))
  check('headers', `${path}: Permissions-Policy set`, !!h.get('permissions-policy'))
  check('headers', `${path}: no X-Powered-By`, !h.get('x-powered-by'), h.get('x-powered-by'))
}
{
  const r = await http('/api/suggest?q=sample')
  check('headers', '/api/suggest answers as JSON', (r.headers.get('content-type') || '').includes('application/json'), r.headers.get('content-type'))
}

// ---------- 2. Database permissions for the public (anon) key ----------
const draft = (await (await db('/quotes?slug=eq.sample-draft&select=id,slug,status')).json())[0]
const pub = (await (await db('/quotes?slug=eq.sample-quote-1&select=id,featured,english_text')).json())[0]
check('setup', 'test database reachable with sample draft and saying', draft && pub, JSON.stringify({ draft, pub }))
// Table and function permissions for the public roles are checked in harness-db-permissions.mjs (an
// in-memory copy): the local test database's network layer drops its connection on "permission denied".

// ---------- 3. Drafts never leak to the public site ----------
{
  const r = await http('/quotes/sample-draft'); check('drafts', 'draft saying page is 404', r.status === 404, r.status)
  // Search for the draft's words; the page may echo the search itself, so look for the rest of its text.
  for (const path of ['/quotes?q=Draft%20placeholder', '/api/suggest?q=Draft%20placeholder', '/sitemap.xml', '/quotes', '/']) {
    const b = await text(await http(path)); check('drafts', `draft text absent from ${path}`, !b.includes('must never appear publicly') && !b.includes('sample-draft'))
  }
  const sm = await text(await http('/sitemap.xml'))
  const subs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.includes('/sitemaps/'))
  for (const u of subs.slice(0, 5)) { const b = await text(await http(new URL(u).pathname)); check('drafts', `draft absent from ${new URL(u).pathname}`, !b.includes('sample-draft')) }
  const robots = await text(await http('/robots.txt'))
  check('drafts', 'robots.txt keeps crawlers out of /admin', /Disallow:\s*\/admin/i.test(robots), robots.slice(0, 200))
}

// ---------- 4. Admin pages locked without a session ----------
const adminPaths = ['/admin', '/admin/quotes', '/admin/quotes/new', `/admin/quotes/${draft?.id}/edit`, '/admin/scholars', '/admin/sources', '/admin/translators', '/admin/categories', '/admin/tags']
for (const path of adminPaths) {
  const r = await http(path); const b = await text(r); const loc = r.headers.get('location') || ''
  const redirected = (r.status >= 300 && r.status < 400 && loc.includes('/admin/login')) || b.includes('NEXT_REDIRECT') || b.includes('/admin/login')
  check('admin-lock', `${path} sends signed-out visitors to sign-in`, redirected, `${r.status} ${loc}`)
  check('admin-lock', `${path} shows no admin data signed out`, !b.includes('Draft placeholder') && !b.includes('Quote actions') && !b.includes('Sign out'))
}
{
  const r = await http('/admin/login'); const b = await text(r)
  check('admin-lock', 'sign-in page is not indexed (noindex)', /<meta[^>]+name="robots"[^>]+noindex/i.test(b) || /noindex/i.test(r.headers.get('x-robots-tag') || ''))
  const s = await (await http('/api/auth/session')).text()
  check('admin-lock', '/api/auth/session is empty when signed out', s.trim() === '{}' || s.trim() === 'null', s.slice(0, 80))
}

// ---------- 5. Sign-in: CSRF token, throttling, open redirects ----------
const jar = (r) => (r.headers.getSetCookie?.() || []).map((c) => c.split(';')[0])
async function credentialsPost({ email, password, ip, csrf = true, callbackUrl = base + '/admin' }) {
  let cookies = [], token = ''
  if (csrf) { const c = await http('/api/auth/csrf'); cookies = jar(c); token = (await c.json()).csrfToken }
  const body = new URLSearchParams({ email, password, callbackUrl, json: 'true', ...(csrf ? { csrfToken: token } : {}) })
  return http('/api/auth/callback/credentials', { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded', Cookie: cookies.join('; '), ...(ip ? { 'X-Forwarded-For': ip } : {}) } })
}
const sessionSet = (r) => jar(r).some((c) => /session-token=./.test(c))
if (PW) {
  const noCsrf = await credentialsPost({ email: EMAIL, password: PW, csrf: false })
  check('sign-in', 'correct password without CSRF token does not sign in', !sessionSet(noCsrf), noCsrf.status)
  const ok = await credentialsPost({ email: EMAIL, password: PW, ip: '198.51.100.10' })
  check('sign-in', 'correct password with CSRF token signs in (control)', sessionSet(ok), ok.status)
  const wrong = await credentialsPost({ email: EMAIL, password: 'definitely-wrong', ip: '198.51.100.11' })
  check('sign-in', 'wrong password does not sign in', !sessionSet(wrong), wrong.status)
  const ghost = await credentialsPost({ email: 'nobody@example.test', password: 'x', ip: '198.51.100.12' })
  check('sign-in', 'unknown email gives the same answer as a wrong password', ghost.status === wrong.status && !sessionSet(ghost), `${ghost.status} vs ${wrong.status}`)
  const ip = `203.0.113.${Math.floor(Math.random() * 200) + 20}`
  for (let i = 0; i < 10; i++) await credentialsPost({ email: EMAIL, password: `wrong-${i}`, ip })
  const locked = await credentialsPost({ email: EMAIL, password: PW, ip })
  check('sign-in', 'after 10 wrong guesses from one address, even the right password is refused', !sessionSet(locked), locked.status)
  const other = await credentialsPost({ email: EMAIL, password: PW, ip: '198.51.100.13' })
  check('sign-in', 'the lock is per address: the admin can still sign in from elsewhere', sessionSet(other), other.status)
  const evil = await credentialsPost({ email: EMAIL, password: PW, ip: '198.51.100.14', callbackUrl: 'https://evil.example/steal' })
  const evilBody = await text(evil); const evilLoc = evil.headers.get('location') || ''
  check('sign-in', 'sign-in never redirects to another site', !evilLoc.includes('evil.example') && !evilBody.includes('evil.example'), `${evilLoc} ${evilBody.slice(0, 120)}`)
  const long = await credentialsPost({ email: EMAIL, password: 'a'.repeat(5000), ip: '198.51.100.15' })
  check('sign-in', 'a 5000-character password is refused without a crash', long.status < 500 && !sessionSet(long), long.status)
  for (const cb of ['https://evil.example', '//evil.example', '/\\evil.example']) {
    const r = await http(`/api/auth/signin?callbackUrl=${encodeURIComponent(cb)}`); const loc = r.headers.get('location') || ''
    check('sign-in', `signin page does not bounce to ${cb}`, !/^(https?:)?\/\/evil/.test(loc) && !loc.startsWith('/\\'), loc)
  }
}

// ---------- 6. Bad input never crashes the server ----------
const nasty = ["'", '"', '%', '\\', ')', '(', '*', ',', 'or=(id.gt.0)', '<script>', '%00', '../../etc/passwd', 'ا'.repeat(300), 'x'.repeat(5000), '{"a":1}', '${7*7}', '🙂🙂']
for (const q of nasty) {
  const label = q.length > 30 ? q.slice(0, 12) + `…(${q.length})` : q
  const a = await http(`/quotes?q=${encodeURIComponent(q)}`); check('input', `/quotes?q=${label} does not error`, a.status < 500, a.status)
  const b = await http(`/api/suggest?q=${encodeURIComponent(q)}`); check('input', `/api/suggest?q=${label} does not error`, b.status < 500, b.status)
}
for (const path of ['/quotes?page=-1', '/quotes?page=abc', '/quotes?page=99999999999999999999', '/quotes?scholar=../../x', '/quotes?category=%27%3B--', '/quotes?sort=drop', '/quotes/%2e%2e%2fadmin', '/quotes/..%5c..%5cwindows', '/quotes/%00', '/gs/not-a-ref', '/gs/GS-99999999', '/sitemaps/abc', '/sitemaps/-1', '/scholars/%3Cscript%3E', '/categories/..', '/random?x=https://evil.example']) {
  const r = await http(path); const b = await text(r)
  check('input', `${path} answers without a server error`, r.status < 500, r.status)
  check('input', `${path} leaks no stack trace`, !/node_modules|at [A-Za-z]+ \(|webpack-internal/.test(b))
}
{
  const r = await http('/random'); const loc = r.headers.get('location') || ''
  check('input', '/random stays on this site', r.status >= 300 && r.status < 400 && (loc.startsWith('/') || loc.startsWith(base) || loc.includes('localhost:3100')), `${r.status} ${loc}`)
  const t = await http('/', { method: 'TRACE' }).catch(() => ({ status: 0 }))
  check('input', 'TRACE is not echoed back', t.status !== 200, t.status)
  for (const m of ['PUT', 'DELETE', 'PATCH']) { const x = await http('/quotes', { method: m }); check('input', `${m} /quotes does not error`, x.status < 500, x.status) }
  const big = await http('/api/suggest?q=' + 'a'.repeat(20000)); check('input', 'very long URL is refused cleanly', big.status < 500, big.status)
}

// ---------- 7. Secrets never reach the browser ----------
{
  const secrets = { 'service-role key': SERVICE, 'NextAuth secret': auditEnv.NEXTAUTH_SECRET, 'JWT signing secret': auditSecret }
  const files = []; const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(js|css|html|json|txt|map)$/.test(f)) files.push(p) } }
  walk('.next/static')
  const hits = []
  for (const f of files) { const c = readFileSync(f, 'utf8'); for (const [n, v] of Object.entries(secrets)) if (v && c.includes(v)) hits.push(`${n} in ${f}`); if (/service_role|SUPABASE_SERVICE_ROLE_KEY|NEXTAUTH_SECRET|password_hash/.test(c)) hits.push(`secret name in ${f}`) }
  check('secrets', `no secrets in ${files.length} browser files`, hits.length === 0, hits.slice(0, 5).join(' | '))
  for (const path of ['/', '/quotes', '/quotes/sample-quote-1', '/admin/login']) { const b = await text(await http(path)); check('secrets', `no secrets in ${path} HTML`, !Object.values(secrets).some((v) => v && b.includes(v)) && !/service_role|password_hash/.test(b)) }
  const sm = await http('/_next/static/chunks/main.js.map'); check('secrets', 'source maps are not published', sm.status === 404 || sm.status === 400, sm.status)
}

// ---------- 8. Browser checks: injection, cookies, server actions, sign-out ----------
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const browser = await chromium.launch({ executablePath: exe })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' })
const page = await ctx.newPage()
page.on('dialog', (d) => { results.push({ area: 'xss', name: 'a script ran (dialog opened)', ok: false, detail: d.message() }); d.dismiss() })
const fired = () => page.evaluate(() => window.__xss === 1)

// Reflected: payloads in the URL.
for (const p of ['<img src=x onerror="window.__xss=1">', '"><script>window.__xss=1</script>', "'-alert(1)-'", 'javascript:window.__xss=1']) {
  await page.goto(`${base}/quotes?q=${encodeURIComponent(p)}`, { waitUntil: 'load' }); await page.waitForTimeout(200)
  check('xss', `search URL payload stays text: ${p.slice(0, 24)}`, !(await fired()))
}
await page.goto(base + '/', { waitUntil: 'load' })
await page.keyboard.press('/'); await page.waitForTimeout(200)
await page.keyboard.type('<img src=x onerror="window.__xss=1">'); await page.waitForTimeout(600)
check('xss', 'typing a payload into the search panel stays text', !(await fired()))

// Stored: a published saying whose fields carry payloads (inserted straight into the test database).
const scholar = (await (await db('/scholars?slug=eq.sample-scholar-a&select=id')).json())[0]
const payload = '</script><script>window.__xss=1</script><img src=x onerror="window.__xss=1">'
const ins = await db('/quotes', SERVICE, { method: 'POST', body: JSON.stringify({ slug: 'xss-probe', english_text: payload, arabic_text: payload, book: payload, scholar_id: scholar?.id, status: 'published', published_at: new Date().toISOString() }) })
check('setup', 'stored-payload saying inserted', ins.ok, `${ins.status} ${(await text(ins)).slice(0, 100)}`)
const probe = await page.goto(base + '/quotes/xss-probe', { waitUntil: 'load' }); await page.waitForTimeout(300)
check('setup', 'stored-payload saying page loads (so the checks below mean something)', probe?.status() === 200, probe?.status())
check('xss', 'stored payload on the saying page stays text (incl. structured data)', !(await fired()))
check('xss', 'payload is shown as plain text on the page', (await page.locator('main').innerText()).includes('window.__xss=1'))
await page.goto(base + '/quotes?q=xss', { waitUntil: 'load' }); await page.waitForTimeout(300)
check('xss', 'stored payload in search results stays text', !(await fired()))
await page.goto(base + '/quotes/xss-probe', { waitUntil: 'load' })
const shareBtn = page.getByRole('button', { name: /Share as image/ }).first()
if (await shareBtn.count()) { await Promise.all([page.waitForEvent('download', { timeout: 5000 }).catch(() => null), shareBtn.click()]); await page.waitForTimeout(500); check('xss', 'making a share image from the payload runs no script', !(await fired())) }
await db('/quotes?slug=eq.xss-probe', SERVICE, { method: 'DELETE' })

if (PW) {
  // Sign in (also checks the callback link cannot send us elsewhere).
  await page.goto(`${base}/admin/login?callbackUrl=${encodeURIComponent('https://evil.example')}&from=${encodeURIComponent('https://evil.example')}`)
  await page.getByLabel('Email').fill(EMAIL); await page.getByLabel('Password').fill(PW); await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 15000 }).catch(() => {})
  check('sign-in', 'after sign-in we stay on this site', new URL(page.url()).host === '127.0.0.1:3100', page.url())
  // The sign-in page's own "next" link (where to go after signing in) must stay inside admin.
  for (const nx of ['https://evil.example', '//evil.example', '/\\evil.example', '/admin/../../evil', 'javascript:alert(1)']) {
    const p2 = await ctx.newPage(); await p2.goto(`${base}/admin/login?next=${encodeURIComponent(nx)}`, { waitUntil: 'load' })
    // Already signed in: the page may bounce straight to admin; either way we must still be on this site.
    if (await p2.getByLabel('Email').count()) { await p2.getByLabel('Email').fill(EMAIL); await p2.getByLabel('Password').fill(PW); await p2.getByRole('button', { name: 'Sign in' }).click(); await p2.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 15000 }).catch(() => {}) }
    const u = new URL(p2.url()); check('sign-in', `sign-in "next=${nx}" stays on this site`, u.host === '127.0.0.1:3100' && u.pathname.startsWith('/admin'), p2.url()); await p2.close()
  }
  const cookies = await ctx.cookies(); const sess = cookies.find((c) => c.name.includes('session-token'))
  check('cookies', 'session cookie exists', !!sess)
  check('cookies', 'session cookie is HttpOnly (scripts cannot read it)', sess?.httpOnly, JSON.stringify(sess && { httpOnly: sess.httpOnly }))
  check('cookies', 'session cookie is SameSite=Lax or Strict', ['Lax', 'Strict'].includes(sess?.sameSite), sess?.sameSite)
  check('cookies', 'session cookie is not readable from page scripts', !(await page.evaluate(() => document.cookie)).includes('session-token'))
  const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join('; ')

  // Capture a real server action (Feature toggle) without letting the browser send it.
  await page.goto(base + '/admin/quotes', { waitUntil: 'load' })
  let captured = null
  await page.route('**/admin/quotes**', async (route) => { const r = route.request(); if (r.method() === 'POST' && r.headers()['next-action'] && !captured) { captured = { headers: r.headers(), body: r.postData(), url: r.url() }; return route.abort() } return route.continue() })
  const row = page.locator('tr, li, article').filter({ hasText: 'Sample Scholar' }).first()
  await (await row.count() ? row : page).getByRole('button', { name: 'Quote actions' }).first().click()
  await page.getByRole('button', { name: /^(Feature|Unfeature)$/ }).first().click(); await page.waitForTimeout(800)
  await page.unroute('**/admin/quotes**')
  check('actions', 'captured an admin server action to replay', !!captured)
  if (captured) {
    const idMatch = captured.body.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/)
    const qid = idMatch?.[0]
    const state = async () => (await (await db(`/quotes?id=eq.${qid}&select=featured`)).json())[0]?.featured
    const before = await state()
    const hdr = { 'content-type': captured.headers['content-type'], 'next-action': captured.headers['next-action'], accept: 'text/x-component', 'next-router-state-tree': captured.headers['next-router-state-tree'] || '' }
    const noCookie = await http(captured.url, { method: 'POST', body: captured.body, headers: { ...hdr, Origin: base } })
    check('actions', 'replaying an admin action with no session changes nothing', (await state()) === before, `${noCookie.status}`)
    const forged = await http(captured.url, { method: 'POST', body: captured.body, headers: { ...hdr, Origin: 'https://evil.example', Cookie: cookieHeader } })
    check('actions', 'a cross-site request (other Origin) with the admin cookie changes nothing', (await state()) === before, `${forged.status}`)
    const noOrigin = await http(captured.url, { method: 'POST', body: captured.body, headers: { ...hdr, Cookie: cookieHeader, 'Sec-Fetch-Site': 'cross-site' } })
    check('actions', 'a request with no Origin from another site changes nothing', (await state()) === before, `${noOrigin.status}`)
    const real = await http(captured.url, { method: 'POST', body: captured.body, headers: { ...hdr, Origin: base, Cookie: cookieHeader } })
    const changed = (await state()) !== before
    check('actions', 'the same request from this site with the cookie works (control)', changed, `${real.status}`)
    if (changed) await db(`/quotes?id=eq.${qid}`, SERVICE, { method: 'PATCH', body: JSON.stringify({ featured: before }) })
  }

  // Sign out, then reuse the old cookie: it must no longer open admin.
  await page.goto(base + '/admin', { waitUntil: 'load' })
  const out = page.getByRole('button', { name: /Sign out|Log out/ }).first()
  if (await out.count()) {
    await out.click(); await page.waitForURL((u) => u.pathname.includes('/login') || u.pathname === '/', { timeout: 10000 }).catch(() => {})
    const stale = await http('/admin/quotes', { headers: { Cookie: cookieHeader } }); const b = await text(stale)
    const blocked = (stale.status >= 300 && stale.status < 400) || b.includes('NEXT_REDIRECT') || !b.includes('Quote actions')
    check('sessions', 'an old session cookie stops working after sign-out', blocked, stale.status)
  } else check('sessions', 'sign-out button found', false)
}
await browser.close()

// ---------- Report ----------
mkdirSync('.harness/report', { recursive: true })
writeFileSync('.harness/report/security.json', JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
const areas = [...new Set(results.map((r) => r.area))]
for (const a of areas) { const rs = results.filter((r) => r.area === a); console.log(`${a.padEnd(12)} ${rs.filter((r) => r.ok).length}/${rs.length}`) }
console.log(`\nsecurity: ${results.length - failed.length} passed, ${failed.length} failed`)
process.exitCode = failed.length ? 1 : 0
