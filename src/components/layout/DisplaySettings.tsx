'use client'

import { useRef, useState, useSyncExternalStore } from 'react'
import { usePopover } from '@/lib/use-popover'
import { ALargeSmall } from 'lucide-react'

// Reader settings live on <html> (data-theme, data-hide-english, --arabic-scale) and in
// localStorage; the inline script in the root layout re-applies them before first paint.
const SCALES = [0.85, 1, 1.15, 1.3, 1.45]

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-hide-english', 'data-text', 'style'] })
  return () => observer.disconnect()
}
const readSnapshot = () => {
  const root = document.documentElement
  const scale = Number.parseFloat(root.style.getPropertyValue('--arabic-scale')) || 1
  return `${root.dataset.theme === 'dark' ? 'dark' : 'light'}|${root.dataset.hideEnglish === 'true' ? 'ar' : 'both'}|${scale}|${root.dataset.text === 'large' ? 'large' : 'normal'}`
}

function save(key: string, value: string | null) {
  try { if (value === null) window.localStorage.removeItem(key); else window.localStorage.setItem(key, value) } catch { /* private mode */ }
}

export function setArabicScale(direction: 1 | -1): number {
  const root = document.documentElement
  const current = Number.parseFloat(root.style.getPropertyValue('--arabic-scale')) || 1
  const index = SCALES.reduce((best, value, i) => (Math.abs(value - current) < Math.abs(SCALES[best] - current) ? i : best), 1)
  const next = SCALES[Math.min(SCALES.length - 1, Math.max(0, index + direction))]
  root.style.setProperty('--arabic-scale', String(next))
  save('gems:arabic-scale', String(next))
  return next
}

export function DisplaySettings() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const [theme, language, scale, textSize] = useSyncExternalStore(subscribe, readSnapshot, () => 'light|both|1|normal').split('|')

  usePopover(ref, open, setOpen, { menu: false })

  function setTheme(next: 'light' | 'dark') {
    const root = document.documentElement
    if (next === 'dark') root.dataset.theme = 'dark'
    else delete root.dataset.theme
    // The phone's browser bar follows the page colour.
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'dark' ? '#0e1424' : '#ffffff')
    document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', next)
    save('gems:theme', next)
  }

  function setTextSize(next: 'normal' | 'large') {
    const root = document.documentElement
    if (next === 'large') root.dataset.text = 'large'
    else delete root.dataset.text
    save('gems:text', next === 'large' ? 'large' : null)
  }

  function setLanguage(next: 'both' | 'ar') {
    const root = document.documentElement
    if (next === 'ar') root.dataset.hideEnglish = 'true'
    else delete root.dataset.hideEnglish
    save('gems:hide-english', next === 'ar' ? 'true' : null)
  }

  return (
    <div className="settings-anchor" ref={ref}>
      <button type="button" className="icon-circle" aria-label="Reading settings" data-tip="Reading settings: theme, language and text size" aria-expanded={open} aria-haspopup="dialog" onClick={() => setOpen((value) => !value)}>
        <ALargeSmall aria-hidden="true" />
      </button>
      {open ? (
        <div className="settings-panel" role="dialog" aria-label="Reading settings">
          <fieldset>
            <legend>Theme</legend>
            <div className="segmented">
              <button type="button" aria-pressed={theme === 'light'} onClick={() => setTheme('light')} data-tip="White background">Light</button>
              <button type="button" aria-pressed={theme === 'dark'} onClick={() => setTheme('dark')} data-tip="Dark background, easier at night">Dark</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Show</legend>
            <div className="segmented">
              <button type="button" aria-pressed={language === 'both'} onClick={() => setLanguage('both')} data-tip="Show the Arabic with its English translation">Arabic + English</button>
              <button type="button" aria-pressed={language === 'ar'} onClick={() => setLanguage('ar')} data-tip="Hide the English and read the Arabic alone">Arabic only</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Text size</legend>
            <div className="segmented">
              <button type="button" aria-pressed={textSize === 'normal'} onClick={() => setTextSize('normal')} data-tip="Standard text size">Normal</button>
              <button type="button" aria-pressed={textSize === 'large'} onClick={() => setTextSize('large')} data-tip="Make all text bigger">Larger</button>
            </div>
          </fieldset>
          <fieldset>
            <legend>Arabic size</legend>
            <div className="segmented size-control">
              <button type="button" onClick={() => setArabicScale(-1)} aria-label="Smaller Arabic text" data-tip="Make the Arabic smaller">A−</button>
              <output aria-live="polite">{Math.round(Number(scale) * 100)}%</output>
              <button type="button" onClick={() => setArabicScale(1)} aria-label="Larger Arabic text" data-tip="Make the Arabic bigger">A+</button>
            </div>
          </fieldset>
        </div>
      ) : null}
    </div>
  )
}
