// Captures every public route at desktop and mobile widths, plus console errors,
// horizontal overflow and load time. Usage: node scripts/harness-shots.mjs [baseUrl] [outDir]
import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const base = process.argv[2] || 'http://127.0.0.1:3100'
const out = resolve(process.argv[3] || '.harness/shots')
mkdirSync(out, { recursive: true })

const routes = [
  ['home', '/'],
  ['quotes', '/quotes'],
  ['quotes-filtered', '/quotes?scholar=sample-scholar-a&tag=sample-beta'],
  ['quotes-search', '/quotes?q=lorem'],
  ['quotes-empty', '/quotes?q=zzzznotfound'],
  ['quote', '/quotes/sample-quote-3'],
  ['quote-long', '/quotes/sample-quote-9'],
  ['scholars', '/scholars'],
  ['scholar', '/scholars/sample-scholar-a'],
  ['categories', '/categories'],
  ['category', '/categories/sample-topic-1'],
  ['sources', '/sources'],
  ['source', '/sources/sample-book-1'],
  ['translators', '/translators'],
  ['translator', '/translators/sample-translator-1'],
  ['saved', '/saved'],
  ['about', '/about'],
  ['404', '/no-such-page'],
]
const viewports = [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]]
const only = process.env.ONLY ? process.env.ONLY.split(',') : null
const vpOnly = process.env.VP || null

// Reuse any installed Playwright Chromium when the pinned build has not been downloaded.
function fallbackChromium() {
  const root = resolve(process.env.LOCALAPPDATA || '', 'ms-playwright')
  if (!existsSync(root)) return undefined
  const dirs = readdirSync(root).filter((d) => d.startsWith('chromium_headless_shell-')).sort().reverse()
  for (const d of dirs) {
    const exe = resolve(root, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe')
    if (existsSync(exe)) return exe
  }
  return undefined
}
const browser = await chromium.launch().catch(() => chromium.launch({ executablePath: process.env.CHROMIUM_PATH || fallbackChromium() }))
const report = []
for (const [vpName, viewport] of viewports) {
  if (vpOnly && vpOnly !== vpName) continue
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, colorScheme: process.env.SCHEME || 'light' })
  for (const [name, path] of routes) {
    if (only && !only.includes(name)) continue
    const page = await context.newPage()
    const errors = []
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
    page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)))
    const t0 = Date.now()
    const res = await page.goto(base + path, { waitUntil: 'networkidle' }).catch((e) => ({ status: () => 'ERR ' + e.message }))
    const ms = Date.now() - t0
    await page.evaluate(() => document.fonts.ready)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    await page.screenshot({ path: `${out}/${vpName}-${name}.png`, fullPage: true })
    report.push({ vp: vpName, name, status: res.status(), ms, overflowPx: overflow, errors })
    await page.close()
  }
  await context.close()
}
await browser.close()
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2))
for (const r of report) console.log(`${r.vp.padEnd(7)} ${r.name.padEnd(16)} ${String(r.status).padEnd(4)} ${String(r.ms).padStart(5)}ms overflow=${r.overflowPx}${r.errors.length ? ' ERR ' + r.errors.join(' | ') : ''}`)
