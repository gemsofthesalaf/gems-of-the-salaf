// Crawls the whole site the way a visitor would: starts at the home page (and at /admin when signed in),
// follows every same-site link, and checks every page it reaches.
// Per page: HTTP status, script errors, console errors, failed requests (images, fonts, data), title,
// description, canonical link, language, one main heading, share-preview tags, images without alt text,
// duplicate ids, and accessibility (axe-core, serious and critical issues) once per kind of page.
// Usage: AUDIT_PW=... node scripts/harness-crawl.mjs   -> .harness/report/crawl.json
import { chromium } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdirSync, writeFileSync } from 'node:fs'

const base = 'http://127.0.0.1:3100'
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const MAX = Number(process.env.CRAWL_MAX || 400)
const results = []
const check = (area, name, ok, detail = '') => { results.push({ area, name, ok: !!ok, detail: String(detail).slice(0, 400) }); if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'}  [${area}] ${name} ${ok ? '' : detail}`) }
// One accessibility scan per kind of page: /quotes/a and /quotes/b are the same template.
const kind = (path) => path.replace(/\?.*$/, '').replace(/\/(quotes|scholars|sources|translators|categories|tags|books|gs|sitemaps)\/[^/]+/, '/$1/:item').replace(/\/admin\/quotes\/[^/]+\/edit/, '/admin/quotes/:id/edit') + (path.includes('?') ? '?…' : '')
const skip = (u) => /\/api\/auth\/signout|\/logout|\/_next\/|\.(png|jpg|svg|xml|txt|ico|webmanifest|json)$/.test(u.pathname)

async function crawl(page, starts, label) {
  const seen = new Set(), queue = [...starts], scanned = new Set()
  const counts = { pages: 0 }
  while (queue.length && counts.pages < MAX) {
    const path = queue.shift(); if (seen.has(path)) continue; seen.add(path)
    const errors = [], consoleErrors = [], failed = []
    const onErr = (e) => errors.push(e.message)
    const onCon = (m) => { if (m.type() === 'error' && !/service ?worker|sw\.js/i.test(m.text())) consoleErrors.push(m.text()) }
    const onResp = (r) => { const u = new URL(r.url()); if (u.origin === base && r.status() >= 400 && !u.pathname.startsWith('/_next/data')) failed.push(`${r.status()} ${u.pathname}`) }
    const onFail = (r) => { const u = new URL(r.url()); if (u.origin === base && !/ERR_ABORTED/.test(r.failure()?.errorText || '')) failed.push(`failed ${u.pathname} ${r.failure()?.errorText}`) }
    page.on('pageerror', onErr); page.on('console', onCon); page.on('response', onResp); page.on('requestfailed', onFail)
    let status = 0
    try { const r = await page.goto(base + path, { waitUntil: 'load', timeout: 30000 }); status = r?.status() ?? 0; await page.waitForTimeout(250) } catch (e) { errors.push(e.message.split('\n')[0]) }
    page.off('pageerror', onErr); page.off('console', onCon); page.off('response', onResp); page.off('requestfailed', onFail)
    counts.pages++
    const where = `${label} ${path}`
    // The made-up page is meant to answer 404; its own 404 response is not an error.
    const expect404 = path === '/no-such-page-404'
    if (expect404) { check('links', 'unknown pages answer 404', status === 404, status); consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((m) => !/404/.test(m))); failed.splice(0, failed.length, ...failed.filter((f) => !f.endsWith(path))) }
    else check('links', `${where} loads`, status >= 200 && status < 400, status)
    check('errors', `${where} has no script errors`, errors.length === 0, errors.join(' | '))
    check('errors', `${where} has no console errors`, consoleErrors.length === 0, consoleErrors.join(' | '))
    check('errors', `${where} has no failed requests`, failed.length === 0, [...new Set(failed)].join(' | '))
    if (expect404) continue
    if (status !== 200) continue

    const info = await page.evaluate(() => {
      const meta = (n) => document.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.getAttribute('content') || ''
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id).filter(Boolean)
      return {
        title: document.title, description: meta('description'), canonical: document.querySelector('link[rel=canonical]')?.getAttribute('href') || '',
        lang: document.documentElement.lang, h1: [...document.querySelectorAll('h1')].filter((h) => !h.closest('[hidden],[aria-hidden="true"]') && h.getClientRects().length).length, h1s: [...document.querySelectorAll('h1')].map((h) => `${h.textContent.trim().slice(0, 30)}${h.closest('[hidden]') ? ' (hidden)' : ''}`).join(' / '), robots: meta('robots'),
        og: { title: meta('og:title'), image: meta('og:image'), type: meta('og:type') }, twitter: meta('twitter:card'),
        noAlt: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).map((i) => i.src.slice(-40)),
        dupIds: [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))],
        links: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
        emptyLinks: [...document.querySelectorAll('a[href],button')].filter((e) => !(e.textContent || '').trim() && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby') && !e.querySelector('img[alt]:not([alt=""]),svg[aria-label],[aria-label]') && !e.closest('[aria-hidden="true"]') && e.getBoundingClientRect().width > 0).map((e) => e.outerHTML.slice(0, 60)),
      }
    })
    const isAdmin = path.startsWith('/admin')
    check('seo', `${where} has a title`, info.title.trim().length > 0 && info.title.length <= 120, info.title)
    check('seo', `${where} has one main heading (h1)`, info.h1 === 1, `${info.h1} visible h1: ${info.h1s}`)
    check('seo', `${where} declares its language`, /^(en|ar)/.test(info.lang), info.lang)
    if (!isAdmin) {
      check('seo', `${where} has a description`, info.description.length >= 30 && info.description.length <= 300, info.description)
      check('seo', `${where} has a canonical link`, !!info.canonical, info.canonical)
      check('seo', `${where} has share-preview tags`, !!info.og.title && !!info.og.image, JSON.stringify(info.og))
    } else check('seo', `${where} is hidden from search engines`, /noindex/.test(info.robots), info.robots)
    check('a11y', `${where} images all have alt text`, info.noAlt.length === 0, info.noAlt.join(', '))
    check('a11y', `${where} has no duplicate ids`, info.dupIds.length === 0, info.dupIds.join(', '))
    check('a11y', `${where} has no unlabeled links or buttons`, info.emptyLinks.length === 0, info.emptyLinks.join(' | '))

    const k = kind(path)
    if (!scanned.has(k)) {
      scanned.add(k)
      for (const theme of ['light', 'dark']) {
        if (theme === 'dark') { await page.evaluate(() => { document.documentElement.dataset.theme = 'dark' }); await page.waitForTimeout(150) }
        const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze().catch((e) => ({ violations: [{ id: 'axe-failed', impact: 'serious', help: e.message, nodes: [] }] }))
        const bad = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
        check('a11y', `${label} ${k} (${theme}) passes accessibility checks`, bad.length === 0, bad.map((v) => `${v.id}: ${v.help} [${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' ; ')}]`).join(' | '))
      }
      await page.evaluate(() => { delete document.documentElement.dataset.theme })
    }

    for (const href of info.links) {
      let u; try { u = new URL(href, base + path) } catch { check('links', `${where} has a valid link ${href}`, false); continue }
      if (u.origin !== base || skip(u)) continue
      const next = u.pathname + u.search
      // Keep the crawl finite: query-string variants of the list pages are sampled, not exhausted.
      if (u.search && [...seen, ...queue].filter((p) => p.startsWith(u.pathname + '?')).length >= 6) continue
      if (!seen.has(next) && !queue.includes(next)) queue.push(next)
    }
  }
  return counts.pages
}

const browser = await chromium.launch({ executablePath: exe })
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', reducedMotion: 'reduce' })
const page = await ctx.newPage()
const publicPages = await crawl(page, ['/', '/about', '/saved', '/random', '/no-such-page-404'], 'public')
let adminPages = 0
if (process.env.AUDIT_PW) {
  await page.goto(base + '/admin/login'); await page.getByLabel('Email').fill('audit@example.test'); await page.getByLabel('Password').fill(process.env.AUDIT_PW); await page.getByRole('button', { name: 'Sign in' }).click(); await page.waitForURL((u) => !u.pathname.endsWith('/login'))
  adminPages = await crawl(page, ['/admin'], 'admin')
}
await browser.close()

mkdirSync('.harness/report', { recursive: true })
writeFileSync('.harness/report/crawl.json', JSON.stringify(results, null, 2))
const failed = results.filter((r) => !r.ok)
for (const a of [...new Set(results.map((r) => r.area))]) { const rs = results.filter((r) => r.area === a); console.log(`${a.padEnd(8)} ${rs.filter((r) => r.ok).length}/${rs.length}`) }
console.log(`\ncrawl: ${publicPages} public + ${adminPages} admin pages; ${results.length - failed.length} passed, ${failed.length} failed`)
process.exitCode = failed.length ? 1 : 0
