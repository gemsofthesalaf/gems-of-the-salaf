// Every public and admin page at 13 screen sizes, from the smallest phone to a 2560px monitor.
// Looks for: sideways scrolling, text cut off, overlapping buttons/links, controls too small to tap,
// tiny text, things off screen, over-long lines on wide screens, and script errors.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const base = 'http://127.0.0.1:3100'
const out = '.harness/audit/sizes'; mkdirSync(out, { recursive: true })
const SIZES = [
  ['phone-320', 320, 568, true], ['phone-360', 360, 780, true], ['phone-390', 390, 844, true], ['phone-430', 430, 932, true],
  ['phone-landscape', 844, 390, true], ['tablet-768', 768, 1024, true], ['tablet-landscape', 1024, 768, true], ['ipad-pro', 1024, 1366, true],
  ['laptop-1280', 1280, 800, false], ['laptop-1366', 1366, 768, false], ['desktop-1440', 1440, 900, false], ['desktop-1920', 1920, 1080, false], ['wide-2560', 2560, 1440, false],
]
const PUBLIC = ['/', '/quotes', '/quotes?q=sample', '/quotes/sample-quote-1', '/scholars', '/scholars/sample-scholar-a', '/categories', '/categories/sample-topic-1', '/sources', '/sources/sample-book-1', '/translators', '/translators/sample-translator-1', '/saved', '/about', '/offline', '/quotes/no-such-saying']
const ADMIN = ['/admin', '/admin/quotes', '/admin/quotes/new', '/admin/scholars', '/admin/tags', '/admin/categories', '/admin/sources', '/admin/translators', '/admin/activity']

const audit = (touch) => {
  const issues = []
  const vw = window.innerWidth
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 && !el.closest('.sr-only') }
  // Inside a box that scrolls or clips (chip strips, admin menu, tag lists): being outside the screen is by design.
  const inScroller = (el) => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const s = getComputedStyle(e); if (/(auto|scroll|hidden)/.test(s.overflowX + s.overflowY) && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1)) return e } return null }
  const clippedOut = (el) => { const sc = inScroller(el); if (!sc) return false; const r = el.getBoundingClientRect(), c = sc.getBoundingClientRect(); return r.bottom <= c.top + 2 || r.top >= c.bottom - 2 || r.right <= c.left + 2 || r.left >= c.right - 2 || r.left < c.left - 1 || r.right > c.right + 1 }
  const name = (el) => `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${[...el.classList].slice(0, 2).map((c) => '.' + c).join('')} "${(el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 24)}"`
  if (document.documentElement.scrollWidth > vw + 1) {
    const wide = [...document.querySelectorAll('body *')].filter((el) => vis(el) && el.getBoundingClientRect().right > vw + 1 && !el.closest('[class*="scroll"], .table-wrap, [style*="overflow"]')).slice(0, 3).map(name)
    issues.push(`sideways scroll (${document.documentElement.scrollWidth}px): ${wide.join(', ')}`)
  }
  // Text cut off: an element that hides overflow but whose text is wider than it (ellipsis is deliberate, so allowed).
  for (const el of document.querySelectorAll('main *, header *, footer *, nav *')) {
    if (!vis(el)) continue
    const s = getComputedStyle(el)
    if ((s.overflowX === 'hidden' || s.overflow === 'hidden') && s.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && el.children.length === 0 && el.textContent.trim()) issues.push(`text cut off: ${name(el)}`)
  }
  // Interactive things overlapping each other, or partly off screen.
  const hits = [...document.querySelectorAll('a[href], button, input, select, textarea, [role="button"], [tabindex="0"]')].filter((el) => vis(el) && !el.closest('[aria-hidden="true"], .sr-only, [inert]'))
  const rects = hits.map((el) => [el, el.getBoundingClientRect()])
  for (let i = 0; i < rects.length; i++) {
    const [a, ra] = rects[i]
    if (clippedOut(a)) continue
    if ((ra.left < -1 || ra.right > vw + 1) && !inScroller(a)) issues.push(`off screen: ${name(a)}`)
    const target = a.matches('input[type="checkbox"], input[type="radio"]') && a.closest('label') ? a.closest('label').getBoundingClientRect() : ra
    if (touch && (target.height < 32 || target.width < 32) && getComputedStyle(a).display !== 'inline' && !a.closest('p, li > p, .prose')) issues.push(`small tap target ${Math.round(ra.width)}x${Math.round(ra.height)}: ${name(a)}`)
    for (let j = i + 1; j < rects.length; j++) {
      const [b, rb] = rects[j]
      if (a.contains(b) || b.contains(a) || clippedOut(b)) continue
      // Inline links that wrap onto two lines have a box wider than their text: compare their real line boxes.
      if (a.getClientRects().length > 1 || b.getClientRects().length > 1) { const la = [...a.getClientRects()], lb = [...b.getClientRects()]; if (!la.some((x) => lb.some((y) => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 4 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 4))) continue }
      const ox = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left), oy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top)
      if (ox > 4 && oy > 4) {
        // Ignore things that sit on different layers (sticky header over content, menus).
        const pa = getComputedStyle(a).position, pb = getComputedStyle(b).position
        if (a.closest('header, .tab-bar, [role="dialog"], [role="menu"]') !== b.closest('header, .tab-bar, [role="dialog"], [role="menu"]')) continue
        if (pa === 'fixed' || pb === 'fixed' || pa === 'sticky' || pb === 'sticky') continue
        issues.push(`overlap: ${name(a)} / ${name(b)}`)
      }
    }
  }
  // Tiny text, and reading lines too long on big screens.
  for (const el of document.querySelectorAll('main p, main li, main a, main span, main dd, footer a, footer p, header a')) {
    if (!vis(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
    const s = getComputedStyle(el)
    if (parseFloat(s.fontSize) < 11.5 && !el.closest('[aria-hidden="true"]')) issues.push(`tiny text ${s.fontSize}: ${name(el)}`)
    if (el.tagName === 'P' && el.getBoundingClientRect().width > 860 && el.textContent.length > 160) issues.push(`line too long ${Math.round(el.getBoundingClientRect().width)}px: ${name(el)}`)
  }
  return [...new Set(issues)]
}

const b = await chromium.launch({ executablePath: exe })
let total = 0, bad = 0
const summary = []
for (const [label, width, height, touch] of SIZES) {
  const ctx = await b.newContext({ viewport: { width, height }, isMobile: touch && width < 900, hasTouch: touch, serviceWorkers: 'block', reducedMotion: 'reduce' })
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message))
  const paths = [...PUBLIC]
  if (process.env.AUDIT_PW) {
    await page.goto(base + '/admin/login'); await page.getByLabel('Email').fill('audit@example.test'); await page.getByLabel('Password').fill(process.env.AUDIT_PW)
    await page.getByRole('button', { name: 'Sign in' }).click(); await page.waitForURL((u) => !u.pathname.endsWith('/login'), { timeout: 15000 }).catch(() => {})
    paths.push(...ADMIN)
  }
  for (const path of paths) {
    total++
    const res = await page.goto(base + path, { waitUntil: 'networkidle' }).catch(() => null)
    await page.waitForTimeout(150)
    const issues = await page.evaluate(audit, touch)
    const status = res?.status() ?? 0
    if (status >= 500) issues.unshift(`HTTP ${status}`)
    if (issues.length) { bad++; summary.push(`${label.padEnd(16)} ${path}\n    ${issues.slice(0, 6).join('\n    ')}${issues.length > 6 ? `\n    …and ${issues.length - 6} more` : ''}`) }
    if (path === '/' || path === '/quotes/sample-quote-1' || path === '/admin/quotes') await page.screenshot({ path: `${out}/${label}${path.replace(/\W+/g, '_')}.png`, fullPage: path !== '/' })
  }
  if (errors.length) summary.push(`${label}: script errors: ${[...new Set(errors)].slice(0, 3).join(' | ')}`)
  await ctx.close()
}
await b.close()
console.log(summary.join('\n'))
console.log(`\n${total} page views, ${total - bad} clean, ${bad} with issues`); process.exitCode = bad ? 1 : 0
