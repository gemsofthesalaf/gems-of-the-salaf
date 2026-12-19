'use client'

import { useEffect } from 'react'

/**
 * One shared hover hint for the whole site. Any element with data-tip="…" shows that line
 * when the mouse rests on it (after a short pause) or when it is reached with the keyboard.
 * Touch screens do not hover, so it stays out of their way.
 */
export function Tooltips() {
  useEffect(() => {
    const tip = document.createElement('div')
    tip.className = 'tooltip'
    tip.setAttribute('role', 'tooltip')
    tip.id = 'site-tooltip'
    tip.hidden = true
    document.body.appendChild(tip)

    let target: HTMLElement | null = null
    let timer: number | undefined
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)')

    const hide = () => {
      window.clearTimeout(timer)
      if (target?.getAttribute('aria-describedby') === tip.id) target.removeAttribute('aria-describedby')
      target = null
      tip.hidden = true
    }

    const show = (el: HTMLElement) => {
      const text = el.dataset.tip
      // Nothing to add when the hint would only repeat what an open menu or dialog already shows.
      if (!text || el.getAttribute('aria-expanded') === 'true') return hide()
      // A pending hint only appears if the mouse is still on the control (or it has keyboard focus).
      if (!el.matches(':hover') && !el.matches(':focus-visible')) return hide()
      target = el
      tip.textContent = text
      tip.hidden = false
      if (!el.hasAttribute('aria-describedby')) el.setAttribute('aria-describedby', tip.id)
      const r = el.getBoundingClientRect()
      const t = tip.getBoundingClientRect()
      const gap = 8
      // Below the control by default; above it when there is no room (e.g. near the bottom edge).
      let top = r.bottom + gap
      if (top + t.height > window.innerHeight - 4) top = r.top - t.height - gap
      const left = Math.min(Math.max(8, r.left + r.width / 2 - t.width / 2), window.innerWidth - t.width - 8)
      tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`
    }

    const onOver = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse' || !canHover.matches) return
      const el = (event.target as Element | null)?.closest<HTMLElement>('[data-tip]')
      if (el === target) return
      hide()
      if (el) { const current = el; timer = window.setTimeout(() => show(current), 350) }
    }
    const onOut = (event: PointerEvent) => {
      if (!target) { window.clearTimeout(timer); return }
      if (!target.contains(event.relatedTarget as Node | null)) hide()
    }
    const onFocus = (event: FocusEvent) => {
      const el = (event.target as Element | null)?.closest<HTMLElement>('[data-tip]')
      if (el && el.matches(':focus-visible')) show(el)
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') hide() }
    // Scrolling moves the page under a shown hint, so hide it; a hint still waiting to appear is kept
    // (show() checks the mouse is still on the control), so a small scroll does not swallow it.
    const onScroll = () => { if (target) hide() }

    document.addEventListener('pointerover', onOver)
    document.addEventListener('pointerout', onOut)
    document.addEventListener('focusin', onFocus)
    document.addEventListener('focusout', hide)
    document.addEventListener('pointerdown', hide, true)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, { passive: true, capture: true })
    window.addEventListener('resize', hide)
    return () => {
      hide()
      document.removeEventListener('pointerover', onOver)
      document.removeEventListener('pointerout', onOut)
      document.removeEventListener('focusin', onFocus)
      document.removeEventListener('focusout', hide)
      document.removeEventListener('pointerdown', hide, true)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, { capture: true })
      window.removeEventListener('resize', hide)
      tip.remove()
    }
  }, [])
  return null
}
