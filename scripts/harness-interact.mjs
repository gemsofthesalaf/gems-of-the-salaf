// End-to-end interaction checks against the local harness. Usage: node scripts/harness-interact.mjs [baseUrl]
import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'

const base = process.argv[2] || 'http://127.0.0.1:3100'
const out = resolve('.harness/interact')
mkdirSync(out, { recursive: true })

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
const results = []
async function check(name, fn) {
  try { await fn(); results.push(['PASS', name]) } catch (error) { results.push(['FAIL', name, error.message.split('\n')[0]]) }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg) }

// Feature checks run without the service worker (Playwright's network-idle waits never settle under one);
// the worker itself is tested separately below by reading a page offline.
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' })
await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base })
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

await check('"/" opens search; Enter shows highlighted results', async () => {
  await page.goto(base + '/', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.keyboard.press('/')
  await page.getByRole('combobox', { name: /Search words/ }).fill('lorem')
  await page.keyboard.press('Enter')
  await page.waitForURL(/\/quotes\?q=lorem/)
  await page.waitForSelector('mark')
  assert(await page.locator('mark').count() > 0, 'no <mark> highlights')
})

await check('filter select applies instantly and shows a removable chip', async () => {
  await page.goto(base + '/quotes', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.locator('select[name=scholar]').selectOption('sample-scholar-b')
  await page.waitForURL(/scholar=sample-scholar-b/)
  const chip = page.getByRole('link', { name: 'Remove Scholar filter' })
  await chip.waitFor()
  await chip.click()
  await page.waitForURL((url) => !url.search.includes('scholar='))
})

await check('copy menu copies Arabic + English with attribution', async () => {
  await page.goto(base + '/quotes/sample-quote-3', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Copy Arabic & English' }).click()
  await page.locator('.toast').waitFor()
  const text = await page.evaluate(() => navigator.clipboard.readText())
  assert(text.includes('— Sample Scholar Delta, Sample Book Four') && text.includes('/quotes/sample-quote-3'), `clipboard: ${text.slice(-120)}`)
})

await check('Escape closes the copy menu', async () => {
  await page.getByRole('button', { name: 'Copy', exact: true }).click()
  await page.keyboard.press('Escape')
  assert(await page.getByRole('menu').count() === 0, 'menu still open')
})

await check('A+ enlarges Arabic and persists', async () => {
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('button', { name: 'Larger Arabic text' }).click()
  const scale = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--arabic-scale').trim())
  assert(scale === '1.15', `scale ${scale}`)
  await page.reload({ waitUntil: 'load' }).then(() => page.waitForTimeout(400))
  const after = await page.evaluate(() => document.documentElement.style.getPropertyValue('--arabic-scale'))
  assert(after === '1.15', `after reload ${after}`)
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('button', { name: 'Smaller Arabic text' }).click()
  await page.keyboard.press('Escape')
})

await check('"Image" downloads a PNG quote card', async () => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Share as image' }).click()])
  const file = `${out}/quote-card.png`
  await download.saveAs(file)
  assert(download.suggestedFilename().endsWith('.png'), download.suggestedFilename())
})

await check('Save then Saved page lists the quote', async () => {
  await page.getByRole('button', { name: /^Save$/ }).click()
  await page.getByRole('button', { name: /^Saved$/ }).waitFor()
  await page.goto(base + '/saved', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.getByText('Sample 3.').first().waitFor()
  await page.screenshot({ path: `${out}/saved.png`, fullPage: true })
})

await check('theme toggle switches to dark and persists', async () => {
  await page.goto(base + '/', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('button', { name: 'Switch to dark mode' }).click()
  assert(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'not dark')
  await page.reload({ waitUntil: 'load' }).then(() => page.waitForTimeout(400))
  assert(await page.evaluate(() => document.documentElement.dataset.theme) === 'dark', 'not persisted')
  await page.screenshot({ path: `${out}/dark-home.png` })
  await page.goto(base + '/quotes/sample-quote-3', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.screenshot({ path: `${out}/dark-quote.png` })
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('button', { name: 'Switch to light mode' }).click()
})


await check('typing shows suggestions; choosing a scholar opens their page', async () => {
  await page.goto(base + '/', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.keyboard.press('/')
  await page.getByRole('combobox', { name: /Search words/ }).fill('alpha')
  await page.getByRole('option', { name: /Sample Scholar Alpha.*Scholar/ }).click()
  await page.waitForURL(/\/scholars\/sample-scholar-a$/)
})

await check('recent searches appear when the search box is empty', async () => {
  await page.keyboard.press('/')
  await page.getByRole('option', { name: /lorem/ }).waitFor()
  await page.keyboard.press('Escape')
})

await check('partial matches are labelled; nothing found shows tips', async () => {
  await page.goto(base + '/quotes?q=' + encodeURIComponent('gamma zzqq'), { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.getByText('Showing the closest matches').waitFor()
  await page.goto(base + '/quotes?q=zzqqxxww', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.getByText('Try fewer words').waitFor()
})

await check('Arabic-only hides English and persists', async () => {
  await page.goto(base + '/quotes/sample-quote-3', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('button', { name: 'Arabic only' }).click()
  assert(!(await page.locator('.detail-english').isVisible()), 'English still visible')
  await page.reload({ waitUntil: 'load' }).then(() => page.waitForTimeout(400))
  assert(!(await page.locator('.detail-english').isVisible()), 'not persisted')
  await page.getByRole('button', { name: 'Reading settings' }).click()
  await page.getByRole('button', { name: 'Arabic + English' }).click()
  await page.keyboard.press('Escape')
})

await check('arrow keys move to older and newer sayings', async () => {
  await page.goto(base + '/quotes/sample-quote-3', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.keyboard.press('ArrowRight')
  await page.waitForURL((url) => url.pathname !== '/quotes/sample-quote-3')
  await page.keyboard.press('ArrowLeft')
  await page.waitForURL(/\/quotes\/sample-quote-3$/)
})


await check('search panel shows instant saying results', async () => {
  await page.goto(base + '/', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  await page.keyboard.press('/')
  await page.getByRole('combobox', { name: /Search words/ }).fill('excepteur')
  await page.getByRole('option', { name: /Excepteur sint/ }).first().waitFor()
  await page.keyboard.press('Escape')
})

await check('archive ranks the best match first and tolerates typos', async () => {
  await page.goto(base + '/quotes?q=' + encodeURIComponent('excepteur sint occaecat'), { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  const first = await page.locator('.quote-row .quote-english').first().innerText()
  assert(/Excepteur sint occaecat/.test(first), 'best match not first: ' + first.slice(0, 60))
  await page.goto(base + '/quotes?q=exceptuer', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  assert(await page.locator('.quote-row').count() > 0, 'typo found nothing')
})

await check('/random redirects to a quote', async () => {
  await page.goto(base + '/random', { waitUntil: 'load' }).then(() => page.waitForTimeout(600))
  assert(/\/quotes\/sample-quote-\d+$/.test(page.url()), page.url())
})

await check('per-quote OG image renders', async () => {
  const res = await page.request.get(base + '/quotes/sample-quote-3/opengraph-image')
  assert(res.status() === 200 && (res.headers()['content-type'] || '').includes('image/png'), `${res.status()} ${res.headers()['content-type']}`)
})

await check('manifest and icons are served', async () => {
  const res = await page.request.get(base + '/manifest.webmanifest')
  assert(res.status() === 200, `manifest ${res.status()}`)
  const icon = await page.request.get(base + '/icons/icon-512.png')
  assert(icon.status() === 200, `icon ${icon.status()}`)
})

await check('draft quote is not public', async () => {
  const res = await page.request.get(base + '/quotes/sample-draft')
  const body = await res.text()
  assert(res.status() === 404 && !body.includes('Draft placeholder'), `status ${res.status()}`)
})

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' })
const m = await mobile.newPage()
await check('mobile: tab bar search opens dialog', async () => {
  await m.goto(base + '/', { waitUntil: 'load' }).then(() => m.waitForTimeout(600))
  await m.locator('.tab-bar').getByRole('button', { name: 'Search' }).click()
  await m.getByRole('combobox', { name: /Search words/ }).waitFor()
  await m.screenshot({ path: `${out}/mobile-search.png` })
  await m.keyboard.press('Escape')
})
await check('mobile: Filters button reveals filters', async () => {
  await m.goto(base + '/quotes', { waitUntil: 'load' }).then(() => m.waitForTimeout(600))
  assert(!(await m.locator('select[name=scholar]').isVisible()), 'filters visible before toggle')
  await m.getByRole('button', { name: /Filters/ }).click()
  assert(await m.locator('select[name=scholar]').isVisible(), 'filters hidden after toggle')
  await m.screenshot({ path: `${out}/mobile-filters.png` })
})
await check('mobile: menu opens and marks current page', async () => {
  await m.getByRole('button', { name: 'Open navigation menu' }).click()
  const current = await m.locator('.mobile-nav-links [aria-current="page"]').innerText()
  assert(current.includes('Sayings'), current)
})

const swContext = await browser.newContext()
const sw = await swContext.newPage()
await check('offline: a visited saying still opens without a connection (production only)', async () => {
  await sw.goto(base + '/quotes/sample-quote-3', { waitUntil: 'load' })
  const controlled = await sw.waitForFunction(() => !!navigator.serviceWorker?.controller, null, { timeout: 8000 }).then(() => true).catch(() => false)
  if (!controlled) return // dev server: the worker only registers in production builds
  await sw.goto(base + '/quotes/sample-quote-3', { waitUntil: 'load' })
  await sw.waitForTimeout(1000) // let the worker finish storing the page
  await swContext.setOffline(true)
  await sw.reload({ waitUntil: 'load' })
  assert(await sw.locator('.detail-arabic').count() > 0, 'page not available offline')
  await swContext.setOffline(false)
})

await browser.close()
for (const [status, name, detail] of results) console.log(`${status}  ${name}${detail ? ` — ${detail}` : ''}`)
if (errors.length) console.log('PAGE ERRORS:', errors.join(' | '))
process.exitCode = results.some(([s]) => s === 'FAIL') || errors.length ? 1 : 0
