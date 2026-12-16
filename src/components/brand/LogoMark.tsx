import type { SVGProps } from 'react'

// Eight-pointed star (khatam): two overlapping squares, drawn as a fine outline.
const STAR = 'M24 5 L29.6 10.5 L37.4 10.6 L37.5 18.4 L43 24 L37.5 29.6 L37.4 37.4 L29.6 37.5 L24 43 L18.4 37.5 L10.6 37.4 L10.5 29.6 L5 24 L10.5 18.4 L10.6 10.6 L18.4 10.5 Z'

export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" {...props}>
      {/* Solid star, no centre hole: at small sizes a hole makes it read as a gear. */}
      <path d={STAR} fill="currentColor" />
    </svg>
  )
}

/** Quiet section divider: hairline, small star, hairline. Decorative only. */
export function Ornament({ className }: { className?: string }) {
  return (
    <div className={`ornament${className ? ` ${className}` : ''}`} aria-hidden="true">
      <span />
      <svg viewBox="0 0 48 48"><path d={STAR} fill="currentColor" /></svg>
      <span />
    </div>
  )
}
