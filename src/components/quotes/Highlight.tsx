import { Fragment } from 'react'

/** Wraps each search word found in the text with <mark>. */
export function Highlight({ text, query }: { text: string; query?: string }) {
  const words = (query ?? '').trim().split(/\s+/).filter((word) => word.length > 1).slice(0, 8)
  if (!words.length) return <>{text}</>
  const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const pattern = new RegExp(`(${escaped.join('|')})`, 'giu')
  const parts = text.split(pattern)
  return <>{parts.map((part, index) => index % 2 === 1 ? <mark key={index}>{part}</mark> : <Fragment key={index}>{part}</Fragment>)}</>
}
