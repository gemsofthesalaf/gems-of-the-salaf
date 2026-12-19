// Hover hints: every control with data-tip shows its line on hover and on keyboard focus, fully on screen,
// and hides again; touch screens never show one. Also lists buttons that still have no hint.
import { chromium } from '@playwright/test'
const exe = process.env.LOCALAPPDATA + '/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe'
const base = 'http://127.0.0.1:3100'
let pass = 0, fail = 0
const out = (ok, name, extra = '') => { if (ok) pass++; else fail++; if (!ok || process.env.VERBOSE) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`) }
const b = await chromium.launch({ executablePath: exe })
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', reducedMotion: 'reduce' })
const page = await ctx.newPage(); await page.addInitScript(() => { window.__log = []; for (const t of ['pointerover', 'pointerout', 'focusout', 'focusin', 'pointerdown']) document.addEventListener(t, (e) => window.__log.push(`${Math.round(performance.now())} ${t} ${e.target?.getAttribute?.('aria-label') || e.target?.tagName}`), true); window.addEventListener('scroll', (e) => window.__log.push(`${Math.round(performance.now())} scroll ${e.target?.className || e.target?.nodeName}`), true) }); const errors = []; page.on('pageerror', (e) => errors.push(e.message))
const missing = new Set()
const checkPage = async (path, opener) => {
  await page.goto(base + path, { waitUntil: 'load' }); await page.waitForTimeout(400)
  if (opener) await opener()
  const handles = await page.locator('[data-tip]:visible').all()
  let n = 0
  for (const el of handles) {
    if (!(await el.isVisible()) || await el.isDisabled().catch(() => false)) continue
    const want = await el.getAttribute('data-tip'); if (!want) continue
    if ((await el.getAttribute('aria-expanded')) === 'true') continue // its menu is already open: no hint by design
    await el.scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(250) // let scrolling (which hides hints) settle
    // Covered by an open menu or dialog: the mouse cannot reach it, so there is nothing to show.
    if (await el.evaluate((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!top && !e.contains(top) && !!top.closest('[role="menu"], [role="dialog"], .action-menu') })) continue
    await page.mouse.move(1, 1); await page.waitForTimeout(60)
    await el.hover({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(450)
    const tip = await page.evaluate(() => { const t = document.getElementById('site-tooltip'); if (!t || t.hidden) return null; const r = t.getBoundingClientRect(); return { text: t.textContent, r: { l: r.left, t: r.top, rr: r.right, b: r.bottom } } })
    const label = `${path}: "${want}"`
    if (!tip) {
      // The open menu may have moved over it while we hovered: then the mouse never reached it.
      if (await el.evaluate((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!top && !e.contains(top) && !!top.closest('[role="menu"], [role="dialog"], .action-menu') })) continue
      const why = await el.evaluate((e) => { const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return `y=${Math.round(r.top)} under=${top ? top.tagName + '.' + top.className : 'none'} expanded=${e.getAttribute('aria-expanded')} menus=${document.querySelectorAll('.action-menu').length} hovered=${document.querySelectorAll(':hover').length ? [...document.querySelectorAll(':hover')].pop().tagName : ''} now=${Math.round(performance.now())} log=${(window.__log || []).slice(-10).join(' | ')}` })
      out(false, `${label} shows on hover`, why); continue
    }
    out(tip.text === want, `${label} shows the right text`, tip.text)
    out(tip.r.l >= 0 && tip.r.t >= 0 && tip.r.rr <= 1280 && tip.r.b <= 800, `${label} fully on screen`, JSON.stringify(tip.r))
    await page.mouse.move(2, 790); await page.waitForTimeout(120)
    out(await page.evaluate(() => document.getElementById('site-tooltip')?.hidden), `${label} hides when the mouse leaves`)
    n++
  }
  // Buttons and button-styled links with no hint (pure text links in sentences are fine without one).
  const bare = await page.evaluate(() => [...document.querySelectorAll('button, a.btn, a.button, [role="menuitem"]')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && !e.closest('[aria-hidden="true"]') && !e.dataset.tip && !e.closest('[data-tip]') }).map((e) => `${e.textContent.trim() || e.getAttribute('aria-label')}`.slice(0, 30)))
  bare.forEach((x) => missing.add(`${path}: ${x}`))
  return n
}
let total = 0
total += await checkPage('/')
total += await checkPage('/quotes')
total += await checkPage('/quotes/sample-quote-1')
total += await checkPage('/quotes/sample-quote-1', async () => { await page.getByRole('group', { name: 'Saying actions' }).getByRole('button', { name: /^Copy/ }).click() })
total += await checkPage('/quotes', async () => { await page.getByRole('button', { name: 'More actions' }).first().click() })
total += await checkPage('/about', async () => { await page.getByRole('button', { name: 'Reading settings' }).click() })
total += await checkPage('/scholars')
total += await checkPage('/saved')
if (process.env.AUDIT_PW) {
  await page.goto(base + '/admin/login'); await page.getByLabel('Email').fill('audit@example.test'); await page.getByLabel('Password').fill(process.env.AUDIT_PW); await page.getByRole('button', { name: 'Sign in' }).click(); await page.waitForURL((u) => !u.pathname.endsWith('/login'))
  total += await checkPage('/admin/quotes')
  total += await checkPage('/admin/quotes', async () => { await page.getByRole('button', { name: 'Quote actions' }).first().click() })
  total += await checkPage('/admin/tags')
  total += await checkPage('/admin/quotes/new')
}
// Keyboard: Tab to the search button shows its hint; Escape hides it.
await page.goto(base + '/quotes', { waitUntil: 'load' }); await page.waitForTimeout(400)
await page.getByRole('button', { name: /Search the archive/ }).focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(150)
out(await page.evaluate(() => !document.getElementById('site-tooltip').hidden), 'keyboard focus shows the hint')
out(await page.evaluate(() => document.activeElement.getAttribute('aria-describedby') === 'site-tooltip'), 'screen readers hear the hint too')
await page.keyboard.press('Escape'); out(await page.evaluate(() => document.getElementById('site-tooltip').hidden), 'Escape hides the hint')
// Touch: tapping never leaves a hint on screen.
const touch = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' }); const tp = await touch.newPage()
await tp.goto(base + '/quotes/sample-quote-1', { waitUntil: 'networkidle' }); await tp.getByRole('button', { name: /^Save$/ }).first().tap(); await tp.waitForTimeout(600)
out(await tp.evaluate(() => document.getElementById('site-tooltip')?.hidden !== false), 'phones: no hint appears on tap')
await touch.close()
console.log(`\nhints checked: ${total}`)
if (missing.size) console.log(`controls without a hint:\n  ${[...missing].join('\n  ')}`)
out(errors.length === 0, 'no script errors', errors.join(' | '))
await b.close(); console.log(`${pass} passed, ${fail} failed`); process.exitCode = fail ? 1 : 0
