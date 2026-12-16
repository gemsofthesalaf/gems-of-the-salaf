// Renders a visual-direction mockup on the real running site by injecting a stylesheet
// (and optional decorative script) into each page. Usage:
//   node scripts/harness-look.mjs <look-folder>   (folder contains look.css and optionally look.js)
// Writes phone + desktop screenshots of home, the sayings list and a saying page into the folder.
import { chromium, devices } from '@playwright/test'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const dir = resolve(process.argv[2] || '.')
const css = existsSync(`${dir}/look.css`) ? readFileSync(`${dir}/look.css`, 'utf8') : ''
const js = existsSync(`${dir}/look.js`) ? readFileSync(`${dir}/look.js`, 'utf8') : ''
const base = process.env.BASE || 'http://127.0.0.1:3100'

function chromiumPath() {
  const root = resolve(process.env.LOCALAPPDATA || '', 'ms-playwright')
  for (const d of readdirSync(root).filter((x) => x.startsWith('chromium_headless_shell-')).sort().reverse()) {
    const exe = resolve(root, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe')
    if (existsSync(exe)) return exe
  }
}
const browser = await chromium.launch({ executablePath: chromiumPath() })
const pages = [['home', '/'], ['list', '/quotes'], ['saying', '/quotes/sample-quote-9']]
const views = [['phone', { ...devices['iPhone 15 Pro'], deviceScaleFactor: 2 }], ['desk', { viewport: { width: 1440, height: 900 } }]]
for (const [vp, opts] of views) {
  const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block', colorScheme: 'light' })
  for (const [name, path] of pages) {
    const page = await ctx.newPage()
    await page.goto(base + path, { waitUntil: 'load' })
    await page.waitForTimeout(400)
    if (css) await page.addStyleTag({ content: css })
    if (js) await page.evaluate(js)
    await page.waitForTimeout(300)
    await page.screenshot({ path: `${dir}/${vp}-${name}.png`, fullPage: vp === 'phone' ? false : true, ...(vp === 'desk' ? { clip: { x: 0, y: 0, width: 1440, height: 1300 } } : {}) })
    if (vp === 'phone') {
      await page.evaluate(() => window.scrollBy(0, window.innerHeight * 0.85))
      await page.waitForTimeout(150)
      await page.screenshot({ path: `${dir}/${vp}-${name}-2.png` })
    }
    await page.close()
  }
  await ctx.close()
}
await browser.close()
console.log('rendered into', dir)
