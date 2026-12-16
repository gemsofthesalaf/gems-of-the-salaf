'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/** ← newer saying, → older saying (ignored while typing or with modifier keys). */
export function KeyboardPager({ newer, older }: { newer?: string; older?: string }) {
  const router = useRouter()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if (target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      if (event.key === 'ArrowLeft' && newer) router.push(newer)
      if (event.key === 'ArrowRight' && older) router.push(older)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [router, newer, older])
  return null
}
