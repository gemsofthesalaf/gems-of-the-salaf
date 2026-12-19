// Mobile UI/UX audit across real phone profiles (iPhone + Android).
// Usage: node scripts/harness-mobile.mjs [baseUrl] [outDir]
// Captures the first screen and the full page per device, and measures tap targets,
// tiny text, off-screen elements, horizontal scroll and fixed bars covering content.
import { chromium, devices } from '@playwright/test'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const base = process.argv[2] || 'http://127.0.0.1:3100'
const out = resolve(process.argv[3] || '.harness/mobile')
mkdirSync(out, { recursive: true })

const phones = [
  ['iphone-se', devices['iPhone SE']],                 // 320x568, smallest iPhone still in use
  ['iphone-13-mini', devices['iPhone 13 Mini']],       // 375x812
  ['iphone-15-pro', devices['iPhone 15 Pro']],         // 393x852
  ['iphone-15-pro-max', devices['iPhone 15 Pro Max']], // 430x932
  ['galaxy-s8', devices['Galaxy S8']],                 // 360x740, small Android
  ['pixel-7', devices['Pixel 7']],                     // 412x915
  ['galaxy-s24', { ...devices['Galaxy S24'] }],        // 360x780
].filter(([, d]) => d)

const routes = (process.env.ROUTES || '/,/quotes,/quotes/QUOTE,/scholars,/categories,/saved,/about').split(',')

function fallbackChromium() {
  const root = resolve(process.env.LOCALAPPDATA || '', 'ms-playwright')
  if (!existsSync(root)) return undefined
  for (const d of readdirSync(root).filter((x) => x.startsWith('chromium_headless_shell-')).sort().reverse()) {
    const exe = resolve(root, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe')
    if (existsSync(exe)) return exe
  }
  return undefined
}
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || fallbackChromium() }))

// Resolve a real quote slug from the archive so the quote page is tested.
let quoteSlug = process.env.QUOTE
if (!quoteSlug) {
  const p = await browser.newPage()
  await p.goto(base + '/quotes', { waitUntil: 'domcontentloaded' })
  quoteSlug = await p.evaluate(() => document.querySelector('a[href^="/quotes/"]:not([href="/quotes"])')?.getAttribute('href')?.split('/').pop() || '')
  await p.close()
}

const audit = () => {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const visible = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' }
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.getAttribute('name') || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 40)
  const small = []
  for (const el of document.querySelectorAll('a, button, select, input, summary, [role="button"]')) {
    if (!visible(el) || el.closest('.sr-only')) continue
    const r = el.getBoundingClientRect()
    if (r.height < 40 || r.width < 40) small.push(`${label(el)} ${Math.round(r.width)}x${Math.round(r.height)}`)
  }
  const tinyText = new Set()
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement
    // Decorative illustrations (aria-hidden) are pictures, not reading text.
    if (!el || !walker.currentNode.textContent.trim() || !visible(el) || el.closest('.sr-only') || el.closest('[aria-hidden="true"]')) continue
    const size = parseFloat(getComputedStyle(el).fontSize)
    if (size < 12) tinyText.add(`${size}px "${walker.currentNode.textContent.trim().slice(0, 30)}"`)
  }
  const offscreen = []
  for (const el of document.querySelectorAll('body *')) {
    if (!visible(el)) continue
    const r = el.getBoundingClientRect()
    if (r.right > vw + 1 || r.left < -1) {
      const s = getComputedStyle(el)
      // Ignore fixed overlays, decorative nodes and anything inside a deliberately clipped scroller.
      if (s.position === 'fixed' || el.closest('[aria-hidden="true"]') || el.closest('.sr-only')) continue
      // Items inside a horizontal scroller (e.g. the topic chip row) are meant to extend past the edge.
      let scroller = el.parentElement, inScroller = false
      while (scroller && scroller !== document.body) { const ox = getComputedStyle(scroller).overflowX; if (ox === 'auto' || ox === 'scroll') { inScroller = true; break } scroller = scroller.parentElement }
      if (inScroller) continue
      offscreen.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} ${Math.round(r.left)}..${Math.round(r.right)}`)
    }
  }
  const header = document.querySelector('.site-header')?.getBoundingClientRect().height || 0
  const tabbar = document.querySelector('.tab-bar')
  const tabH = tabbar && visible(tabbar) ? tabbar.getBoundingClientRect().height : 0
  const bodyPad = parseFloat(getComputedStyle(document.body).paddingBottom)
  const main = document.querySelector('main')
  const firstContent = main?.querySelector('h1:not(.sr-only), blockquote, .quote-card, .state-panel')
  return {
    vw, vh,
    hScroll: document.documentElement.scrollWidth - vw,
    headerPx: Math.round(header), tabBarPx: Math.round(tabH), bodyPadBottom: bodyPad, tabBarCoversContent: tabH > 0 && bodyPad + 1 < tabH,
    firstContentTop: firstContent ? Math.round(firstContent.getBoundingClientRect().top) : null,
    smallTargets: small.slice(0, 25), smallTargetCount: small.length,
    tinyText: [...tinyText].slice(0, 12), tinyTextCount: tinyText.size,
    offscreen: offscreen.slice(0, 10), offscreenCount: offscreen.length,
    pageHeightScreens: Math.round(document.documentElement.scrollHeight / vh * 10) / 10,
  }
}

const report = []
for (const [name, device] of phones) {
  const context = await browser.newContext({ ...device, deviceScaleFactor: 2 })
  for (const route of routes) {
    const path = route.replace('QUOTE', quoteSlug)
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
    const t0 = Date.now()
    const res = await page.goto(base + path, { waitUntil: 'networkidle', timeout: 60000 }).catch((e) => ({ status: () => 'ERR ' + e.message.slice(0, 60) }))
    const ms = Date.now() - t0
    await page.evaluate(() => document.fonts.ready).catch(() => undefined)
    const slug = route === '/' ? 'home' : route.replace(/^\//, '').replace(/\//g, '-').replace('QUOTE', 'detail')
    await page.screenshot({ path: `${out}/${name}__${slug}__screen.png`, timeout: 90000 })
    await page.screenshot({ path: `${out}/${name}__${slug}__full.png`, fullPage: true, scale: 'css', timeout: 90000 }).catch(() => undefined)
    const metrics = await page.evaluate(audit)
    report.push({ device: name, route: path, status: res.status(), ms, errors, ...metrics })
    await page.close()
  }
  await context.close()
}
await browser.close()
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2))
for (const r of report) {
  console.log(`${r.device.padEnd(18)} ${r.route.padEnd(22).slice(0, 22)} ${String(r.status).padEnd(3)} ${String(r.ms).padStart(5)}ms ${r.vw}x${r.vh} hscroll=${r.hScroll} header=${r.headerPx} firstTop=${r.firstContentTop} screens=${r.pageHeightScreens} smallTap=${r.smallTargetCount} tinyText=${r.tinyTextCount} offscreen=${r.offscreenCount}${r.tabBarCoversContent ? ' TABBAR-COVERS' : ''}${r.errors.length ? ' ERR ' + r.errors.join('|') : ''}`)
}
const problems = report.filter((r) => r.status >= 400 || r.hScroll || r.smallTargetCount || r.tinyTextCount || r.offscreenCount || r.tabBarCoversContent || r.errors.length)
console.log(`\n${report.length} phone views, ${report.length - problems.length} clean, ${problems.length} with problems`)
process.exitCode = problems.length ? 1 : 0
