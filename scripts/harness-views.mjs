// Exhaustive visual sweep: every page and every overlay, at five screen sizes, light + dark.
// For overlays it also measures: fully inside the viewport? covered by anything (e.g. the tab bar)?
// Usage: node scripts/harness-views.mjs [baseUrl] [outDir]
import { chromium, devices } from '@playwright/test'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const base = process.argv[2] || 'http://127.0.0.1:3100'
const out = resolve(process.argv[3] || '.harness/views')
mkdirSync(out, { recursive: true })
function chromiumPath() {
  const root = resolve(process.env.LOCALAPPDATA || '', 'ms-playwright')
  for (const d of readdirSync(root).filter((x) => x.startsWith('chromium_headless_shell-')).sort().reverse()) {
    const exe = resolve(root, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'); if (existsSync(exe)) return exe
  }
}
const sizes = [
  ['se', { ...devices['iPhone SE'], deviceScaleFactor: 2 }],
  ['s8', { ...devices['Galaxy S8'], deviceScaleFactor: 2 }],
  ['ip15', { ...devices['iPhone 15 Pro'], deviceScaleFactor: 2 }],
  ['ipad', { ...devices['iPad Mini'], deviceScaleFactor: 1 }],
  ['desk', { viewport: { width: 1440, height: 900 } }],
]
const pages = [['home', '/'], ['sayings', '/quotes'], ['results', '/quotes?q=lorem'], ['saying', '/quotes/sample-quote-9'], ['scholars', '/scholars'], ['scholar', '/scholars/sample-scholar-a'], ['topics', '/categories'], ['topic', '/categories/sample-topic-1'], ['books', '/sources'], ['book', '/sources/sample-book-1'], ['translators', '/translators'], ['saved', '/saved'], ['about', '/about'], ['notfound', '/no-such-page']]

const measure = async (page, selector) => page.evaluate((sel) => {
  const el = document.querySelector(sel)
  if (!el) return { found: false }
  const r = el.getBoundingClientRect(); const vw = window.innerWidth; const vh = window.innerHeight
  const pts = [[r.left + 6, r.top + 6], [r.right - 6, r.top + 6], [r.left + 6, r.bottom - 6], [r.right - 6, r.bottom - 6], [(r.left + r.right) / 2, (r.top + r.bottom) / 2]]
  const covered = pts.filter(([x, y]) => x >= 0 && y >= 0 && x <= vw && y <= vh).filter(([x, y]) => { const t = document.elementFromPoint(x, y); return t && !el.contains(t) }).length
  return { found: true, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top), bottom: Math.round(r.bottom), vw, vh,
    inside: r.left >= -1 && r.right <= vw + 1 && r.top >= -1 && r.bottom <= vh + 1, covered }
}, selector)

const browser = await chromium.launch({ executablePath: chromiumPath() })
const report = []
for (const [size, opts] of sizes) {
  for (const theme of ['light', 'dark']) {
    const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block' })
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
    if (theme === 'dark') await ctx.addInitScript(() => { try { localStorage.setItem('gems:theme', 'dark') } catch {} })
    const page = await ctx.newPage()
    const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 120)))
    for (const [name, path] of pages) {
      await page.goto(base + path, { waitUntil: 'load' }); await page.waitForTimeout(450)
      await page.screenshot({ path: `${out}/${size}-${theme}-${name}.png` })
      const hScroll = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      report.push({ size, theme, view: name, hScroll, errors: errors.splice(0) })
    }
    if (theme === 'light') {
      const isPhoneOrTablet = size !== 'desk'
      const overlay = async (view, path, open, selector) => {
        await page.goto(base + path, { waitUntil: 'load' }); await page.waitForTimeout(450)
        try { await open() } catch (e) { report.push({ size, theme, view, error: 'could not open: ' + e.message.split('\n')[0] }); return }
        await page.waitForTimeout(350)
        await page.screenshot({ path: `${out}/${size}-overlay-${view}.png` })
        report.push({ size, theme, view, overlay: await measure(page, selector) })
      }
      if (isPhoneOrTablet) await overlay('menu', '/', () => page.getByRole('button', { name: 'Open navigation menu' }).click(), '.mobile-nav-content')
      await overlay('search-empty', '/quotes', () => page.keyboard.press('/'), '.search-dialog')
      await overlay('search-typed', '/quotes', async () => { await page.keyboard.press('/'); await page.getByRole('combobox').fill('sample'); await page.waitForTimeout(600) }, '.search-dialog')
      await overlay('settings-home', '/', () => page.getByRole('button', { name: 'Reading settings' }).click(), '.settings-panel')
      await overlay('settings-saying', '/quotes/sample-quote-9', () => page.getByRole('button', { name: 'Reading settings' }).click(), '.settings-panel')
      await overlay('rowmenu', '/quotes', async () => { const b = page.getByRole('button', { name: 'More actions' }).first(); await b.scrollIntoViewIfNeeded(); await b.click() }, '.row-menu .menu')
      await overlay('copymenu', '/quotes/sample-quote-9', async () => { const b = page.getByRole('button', { name: 'Copy', exact: true }); await b.scrollIntoViewIfNeeded(); await b.click() }, '.quote-actions .menu')
      if (isPhoneOrTablet) await overlay('filters', '/quotes', async () => { const t = page.getByRole('button', { name: /Filters/ }); if (await t.isVisible()) await t.click() }, '.filter-grid')
      await overlay('toast', '/quotes/sample-quote-9', async () => { const b = page.getByRole('button', { name: 'Copy', exact: true }); await b.scrollIntoViewIfNeeded(); await b.click(); await page.getByRole('menuitem', { name: 'Copy English' }).click() }, '.toast')
      await overlay('settings-large', '/quotes/sample-quote-9', async () => { await page.getByRole('button', { name: 'Reading settings' }).click(); await page.getByRole('button', { name: 'Larger', exact: true }).click(); await page.getByRole('button', { name: 'Arabic only' }).click() }, '.settings-panel')
      await page.evaluate(() => { localStorage.removeItem('gems:text'); localStorage.removeItem('gems:hide-english') })
    }
    await ctx.close()
  }
}
await browser.close()
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1))
for (const r of report) {
  if (r.overlay) console.log(`${r.size.padEnd(5)} overlay ${r.view.padEnd(16)} ${r.overlay.found ? `inside=${r.overlay.inside} covered=${r.overlay.covered} [${r.overlay.left},${r.overlay.top} → ${r.overlay.right},${r.overlay.bottom}] of ${r.overlay.vw}x${r.overlay.vh}` : 'NOT FOUND'}`)
  else if (r.error) console.log(`${r.size.padEnd(5)} overlay ${r.view.padEnd(16)} ERROR ${r.error}`)
  else if (r.hScroll > 0 || r.errors.length) console.log(`${r.size.padEnd(5)} ${r.theme.padEnd(5)} ${r.view.padEnd(12)} hScroll=${r.hScroll} ${r.errors.join('|')}`)
}
console.log('views captured:', report.length)
