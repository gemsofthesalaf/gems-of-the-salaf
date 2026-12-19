// The controls the interaction harness never exercised.
import { chromium } from '@playwright/test'
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const base = 'http://127.0.0.1:3100'
let pass = 0, fail = 0
const out = (ok, name, extra = '') => { if (ok) pass++; else fail++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`) }
const b = await chromium.launch({ executablePath: exe })
for (const [device, vp, phone] of [['desktop', { width: 1280, height: 900 }, false], ['phone', { width: 360, height: 780 }, true]]) {
  const ctx = await b.newContext({ viewport: vp, isMobile: phone, hasTouch: phone, serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] })
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message))
  const clip = () => page.evaluate(() => navigator.clipboard.readText())
  await page.goto(base + '/quotes/sample-quote-1', { waitUntil: 'networkidle' })
  const arabic = (await page.locator('.detail-arabic').innerText()).trim(); const english = (await page.locator('.detail-english').first().innerText()).trim()
  const menu = async (item) => { await page.getByRole('group', { name: 'Saying actions' }).getByRole('button', { name: /^Copy$/ }).click(); await page.getByRole('menuitem', { name: item, exact: true }).click(); await page.waitForTimeout(250); return clip() }
  let t = await menu('Copy Arabic & English'); out(t.includes(arabic.slice(0, 20)) && t.includes(english.slice(0, 20)), `${device}: Copy Arabic & English`)
  t = await menu('Copy Arabic'); out(t.includes(arabic.slice(0, 20)) && !t.includes(english.slice(0, 20)), `${device}: Copy Arabic (Arabic only)`)
  t = await menu('Copy English'); out(t.includes(english.slice(0, 20)) && !t.includes(arabic.slice(0, 20)), `${device}: Copy English (English only)`)
  t = await menu('Copy link'); out(/^https?:\/\/[^ ]+\/(quotes\/sample-quote-1|gs\/1)$/.test(t.trim()), `${device}: Copy link`, t.trim())
  t = await menu('Copy Arabic & English'); out(/Sample Scholar/.test(t) && /GS-0001|sample-quote-1/.test(t), `${device}: copied text says who said it and where it is from`, JSON.stringify(t.slice(-120)))
  // A status message appears once per copy (not twice)
  const toasts = await page.locator('[role="status"]:visible').allInnerTexts(); out(toasts.filter((x) => /cop/i.test(x)).length <= 1, `${device}: one "copied" message, not duplicates`, JSON.stringify(toasts))
  // Share falls back to copying the link when the device has no share sheet
  await page.evaluate(() => { delete navigator.share; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }) })
  await page.evaluate(() => navigator.clipboard.writeText('')); await page.getByRole('button', { name: /^Share$/ }).click(); await page.waitForTimeout(300)
  out(/quotes\/sample-quote-1|gs\/1/.test(await clip()), `${device}: Share without a share sheet copies the link`)
  // Save / unsave toggles and the Saved page's remove button
  await page.getByRole('button', { name: /^Save$/ }).first().click(); await page.waitForTimeout(200)
  out(await page.getByRole('button', { name: /^Saved$/ }).first().isVisible(), `${device}: Save turns into Saved`)
  await page.goto(base + '/saved', { waitUntil: 'networkidle' })
  const before = await page.locator('.quote-row').count()
  await page.getByRole('button', { name: 'Remove from saved' }).first().click(); await page.waitForTimeout(300)
  out((await page.locator('.quote-row').count()) === before - 1, `${device}: Remove from saved removes it`, `${before} -> ${await page.locator('.quote-row').count()}`)
  // Row "More actions" menu on the list
  await page.goto(base + '/quotes', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'More actions' }).first().click()
  const items = await page.getByRole('menuitem').allInnerTexts(); out(items.length >= 2, `${device}: row menu opens with actions`, items.join(' / '))
  const box = await page.getByRole('menu').first().boundingBox(); out(box && box.x >= 0 && box.x + box.width <= vp.width + 1, `${device}: row menu fully on screen`)
  await page.keyboard.press('Escape')
  // Paging
  const next = page.getByRole('navigation', { name: 'Pagination' }).getByRole('link', { name: /Next|2/ }).first()
  if (await next.count()) { await next.click(); await page.waitForURL(/page=2/); out(true, `${device}: pagination goes to page 2`) } else out(true, `${device}: (one page of sample data, no paging to test)`)
  // Search panel: Clear search empties the box and keeps focus there
  const opener = phone ? page.getByRole('navigation', { name: 'Quick navigation' }).getByRole('button', { name: /Search/ }) : page.getByRole('button', { name: /Search the archive/ })
  await opener.first().click(); await page.keyboard.type('sample'); await page.getByRole('button', { name: 'Clear search' }).click()
  const box2 = page.getByRole('dialog').getByRole('combobox').or(page.getByRole('dialog').getByRole('searchbox')).first()
  out((await box2.inputValue()) === '' && (await box2.evaluate((el) => el === document.activeElement)), `${device}: Clear search empties the box and keeps focus`)
  await page.keyboard.press('Escape')
  // Random saying and GS short link
  await page.goto(base + '/random'); out(/\/quotes\/sample-quote-/.test(page.url()), `${device}: Random saying opens a saying`)
  await page.goto(base + '/gs/1'); out(page.url().endsWith('/quotes/sample-quote-1'), `${device}: GS-0001 link opens its saying`)
  out(errors.length === 0, `${device}: no script errors`, errors.join(' | '))
  await ctx.close()
}
await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0
