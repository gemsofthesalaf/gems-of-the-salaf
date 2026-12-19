// Every option in the Aa (reading settings) panel, on every kind of page, on desktop and phones.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const base = 'http://127.0.0.1:3100'
const shots = '.harness/audit/reading'; mkdirSync(shots, { recursive: true })
const PAGES = ['/', '/quotes', '/quotes/sample-quote-1', '/scholars/sample-scholar-a', '/categories/sample-topic-1', '/sources/sample-book-1', '/translators/sample-translator-1', '/saved', '/about', '/scholars', '/categories']
const DEVICES = [['desktop', 1440, 900, false], ['iphone-se', 320, 568, true], ['galaxy', 360, 780, true]]
let pass = 0, fail = 0
const out = (ok, name, extra = '') => { if (ok) pass++; else fail++; if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`) }

// In-page probes
const probe = () => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) > 0.05 }
  const ownText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 1)
  const all = [...document.querySelectorAll('main *, header *, footer *, [role="dialog"] *')].filter((el) => ownText(el) && vis(el))
  // English saying text in the sample data starts "Sample N."
  const english = all.filter((el) => /^\s*Sample \d+\./.test(el.textContent) && !el.closest('[dir="rtl"]')).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`)
  const arabic = all.filter((el) => el.closest('[lang="ar"]') && /[؀-ۿ]{3}/.test(el.textContent)).length
  // Contrast of every visible text against its real background
  const rgba = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0]; return c.startsWith('color(srgb') ? [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1] : [m[0], m[1], m[2], m[3] ?? 1] }
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const bgOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== 'none' && !s.backgroundImage.startsWith('url(')) return null; const c = rgba(s.backgroundColor); if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break } } const page = rgba(getComputedStyle(document.body).backgroundColor); let acc = page[3] >= 1 ? page.slice(0, 3) : [255, 255, 255]; for (const c of layers.reverse()) acc = acc.map((v, i) => v * (1 - c[3]) + c[i] * c[3]); return acc }
  const low = []
  for (const el of all) {
    const s = getComputedStyle(el); const bg = bgOf(el); if (!bg) continue
    const fg0 = rgba(s.color); const fg = fg0.slice(0, 3).map((v, i) => v * fg0[3] + bg[i] * (1 - fg0[3]))
    const [a, b] = [lum(fg), lum(bg)]; const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    const size = parseFloat(s.fontSize); const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700)
    if (el.closest('[aria-disabled="true"], :disabled, .is-disabled')) continue
    if (ratio < (large ? 3 : 4.5)) low.push(`${el.tagName.toLowerCase()}.${[...el.classList].join('.') || '-'} "${el.textContent.trim().slice(0, 28)}" ${ratio.toFixed(2)}`)
  }
  const en = [...document.querySelectorAll('.quote-english, .reading-english, .detail-english, .v4-today-en, .profile-bio, .page-header p, main p')].find(vis)
  const ar = [...document.querySelectorAll('.quote-arabic, .reading-arabic, .detail-arabic, .today-arabic, .v4-today-ar')].find(vis)
  return {
    english: [...new Set(english)], arabic, low: [...new Set(low)].slice(0, 8),
    enSize: en ? parseFloat(getComputedStyle(en).fontSize) : 0, arSize: ar ? parseFloat(getComputedStyle(ar).fontSize) : 0,
    hscroll: document.documentElement.scrollWidth > window.innerWidth + 1,
    bodyBg: getComputedStyle(document.body).backgroundColor,
    attrs: { theme: document.documentElement.dataset.theme ?? '', text: document.documentElement.dataset.text ?? '', hide: document.documentElement.dataset.hideEnglish ?? '', scale: document.documentElement.style.getPropertyValue('--arabic-scale') },
    meta: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
  }
}

const b = await chromium.launch({ executablePath: exe })
for (const [device, width, height, phone] of DEVICES) {
  const ctx = await b.newContext({ viewport: { width, height }, isMobile: phone, hasTouch: phone, serviceWorkers: 'block' })
  const page = await ctx.newPage()
  const errors = []; page.on('pageerror', (e) => errors.push(e.message))
  // Something saved, so the Saved page has content to test.
  await page.goto(base + '/quotes/sample-quote-2'); await page.getByRole('button', { name: /^Save/ }).first().click().catch(() => {})

  const openPanel = async () => {
    const btn = page.getByRole('button', { name: 'Reading settings' }).first()
    if (!(await btn.isVisible())) { const menu = page.getByRole('button', { name: 'Open navigation menu' }); if (await menu.isVisible()) await menu.click() }
    if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click()
    const panel = page.getByRole('dialog', { name: 'Reading settings' }); await panel.waitFor({ timeout: 4000 })
    return panel
  }
  const closePanel = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(100) }
  const click = async (name) => { const panel = await openPanel(); await panel.getByRole('button').filter({ hasText: new RegExp('^' + name.replace(/[+]/g, '\\+') + '$') }).click(); await page.waitForTimeout(150) }

  for (const path of PAGES) {
    const tag = `${device} ${path}`
    await page.goto(base + path, { waitUntil: 'networkidle' }); await page.waitForTimeout(300)
    const light = await page.evaluate(probe)
    // Panel: opens, fully on screen, comfortable buttons on phones, Escape closes and returns focus.
    const panel = await openPanel()
    const box = await panel.boundingBox()
    out(box && box.x >= 0 && box.y >= 0 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1, `${tag}: panel fully on screen`, JSON.stringify(box))
    if (phone) {
      const small = await panel.locator('button').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 40).length)
      out(small === 0, `${tag}: panel buttons are at least 40px tall`, `${small} smaller`)
    }
    await closePanel()
    out(!(await page.getByRole('dialog', { name: 'Reading settings' }).isVisible()), `${tag}: Escape closes the panel`)
    out(await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Reading settings'), `${tag}: focus returns to the Aa button`)

    // Dark
    await click('Dark'); await page.waitForTimeout(400)
    const dark = await page.evaluate(probe)
    out(dark.attrs.theme === 'dark' && dark.bodyBg !== light.bodyBg, `${tag}: Dark changes the page`, dark.bodyBg)
    out(dark.meta === '#0e1424', `${tag}: phone browser bar turns dark`, dark.meta)
    out(dark.low.length === 0, `${tag}: dark mode text is readable`, dark.low.join(' | '))
    out(light.low.length === 0, `${tag}: light mode text is readable`, light.low.join(' | '))
    if (PAGES.indexOf(path) < 3) await page.screenshot({ path: `${shots}/${device}${path.replace(/\W+/g, '_')}-dark.png` })
    await page.reload({ waitUntil: 'load' })
    out((await page.evaluate(probe)).attrs.theme === 'dark', `${tag}: Dark survives reload`)
    await click('Light')
    const back = await page.evaluate(probe)
    out(back.attrs.theme === '' && back.bodyBg === light.bodyBg && back.meta === '#ffffff', `${tag}: Light switches back fully`, back.meta)

    // Arabic only
    await click('Arabic only')
    const ar = await page.evaluate(probe)
    out(ar.english.length === 0, `${tag}: Arabic only hides every English saying`, ar.english.join(', '))
    out(light.arabic === 0 || ar.arabic > 0, `${tag}: Arabic stays visible`, String(ar.arabic))
    if (PAGES.indexOf(path) < 3) await page.screenshot({ path: `${shots}/${device}${path.replace(/\W+/g, '_')}-arabic-only.png` })
    await click('Arabic + English')
    const both = await page.evaluate(probe)
    out(both.english.length === light.english.length, `${tag}: Arabic + English brings English back`, `${both.english.length}/${light.english.length}`)

    // Larger text
    await click('Larger')
    const large = await page.evaluate(probe)
    out(light.enSize === 0 || large.enSize > light.enSize, `${tag}: Larger enlarges English text`, `${light.enSize} -> ${large.enSize}`)
    out(!large.hscroll, `${tag}: Larger does not cause sideways scrolling`)
    await click('Normal')
    out((await page.evaluate(probe)).enSize === light.enSize, `${tag}: Normal restores text size`)

    // Arabic size: A+ to the top, A- to the bottom
    if (light.arSize) {
      const sizes = [light.arSize]; const p = await openPanel()
      for (let i = 0; i < 5; i++) { await p.getByRole('button', { name: 'Larger Arabic text' }).click(); sizes.push((await page.evaluate(probe)).arSize) }
      const top = await p.locator('output').innerText()
      out(sizes[1] > sizes[0] && sizes[2] > sizes[1] && top === '145%', `${tag}: A+ grows Arabic up to 145%`, `${sizes.join(' ')} ${top}`)
      out(!(await page.evaluate(probe)).hscroll, `${tag}: largest Arabic does not cause sideways scrolling`)
      for (let i = 0; i < 6; i++) await p.getByRole('button', { name: 'Smaller Arabic text' }).click()
      const bottom = await p.locator('output').innerText(); const min = (await page.evaluate(probe)).arSize
      out(bottom === '85%' && min < light.arSize, `${tag}: A- shrinks Arabic down to 85%`, `${min} ${bottom}`)
      await p.getByRole('button', { name: 'Larger Arabic text' }).click()
      out((await p.locator('output').innerText()) === '100%', `${tag}: back to 100%`)
      await closePanel()
    }
  }

  // Settings apply before the page's scripts load (no flash of the wrong theme or language).
  await click('Dark'); await click('Arabic only'); await click('Larger'); await closePanel()
  const page2 = await ctx.newPage()
  await page2.route(/\/_next\/static\/chunks\//, (r) => r.abort())
  await page2.goto(base + '/quotes', { waitUntil: 'domcontentloaded' })
  const early = await page2.evaluate(probe)
  out(early.attrs.theme === 'dark' && early.attrs.hide === 'true' && early.attrs.text === 'large', `${device}: settings apply before scripts load (no flash)`, JSON.stringify(early.attrs))
  await page2.close()
  await page.goto(base + '/about'); await click('Light'); await click('Arabic + English'); await click('Normal'); await closePanel()
  const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('gems:') && k !== 'gems:saved:v1' && !k.startsWith('gems:recent')).map((k) => `${k}=${localStorage.getItem(k)}`))
  out(stored.every((s) => /theme=light|arabic-scale=1$/.test(s)), `${device}: switching back leaves clean defaults`, stored.join(', '))
  out(errors.length === 0, `${device}: no script errors`, errors.slice(0, 3).join(' | '))
  await ctx.close()
}
await b.close()
console.log(`\n${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0
