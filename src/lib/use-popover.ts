'use client'

import { useCallback, useEffect, type RefObject } from 'react'

/**
 * Shared behaviour for the small pop-up menus and panels (row ⋯ menu, Copy menu, reading settings):
 * closes on outside press, on Escape and when focus leaves; Escape and choosing an item send focus back
 * to the button that opened it; in menus, arrow keys, Home and End move between items.
 * `ref` wraps both the trigger (marked aria-haspopup) and the pop-up.
 */
export function usePopover(ref: RefObject<HTMLElement | null>, open: boolean, setOpen: (open: boolean) => void, { menu = true } = {}) {
  const close = useCallback((returnFocus = true) => {
    setOpen(false)
    if (returnFocus) ref.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus({ preventScroll: true })
  }, [ref, setOpen])

  useEffect(() => {
    if (!open) return
    const root = ref.current
    const items = () => Array.from(root?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
    if (menu) items()[0]?.focus({ preventScroll: true })

    const onPointer = (event: PointerEvent) => { if (!root?.contains(event.target as Node)) setOpen(false) }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); return }
      if (!menu || !root?.contains(document.activeElement)) return
      const list = items()
      if (!list.length) return
      const at = list.indexOf(document.activeElement as HTMLElement)
      const next = event.key === 'ArrowDown' ? (at + 1) % list.length
        : event.key === 'ArrowUp' ? (at - 1 + list.length) % list.length
        : event.key === 'Home' ? 0
        : event.key === 'End' ? list.length - 1
        : -1
      if (next >= 0) { event.preventDefault(); list[next].focus() }
      // Arrow keys belong to the open menu, never to page-level shortcuts.
      if (event.key.startsWith('Arrow')) event.preventDefault()
    }
    const onFocusOut = (event: FocusEvent) => {
      const to = event.relatedTarget as Node | null
      if (to && !root?.contains(to)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    root?.addEventListener('focusout', onFocusOut)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
      root?.removeEventListener('focusout', onFocusOut)
    }
  }, [open, ref, setOpen, close, menu])

  return close
}
