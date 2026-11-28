import type { SVGProps } from 'react'

/** Faceted gem mark used for the header, footer and app icons. */
export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true" {...props}>
      <path d="M14 7h20l10 13L24 43 4 20 14 7Z" strokeWidth="2.6" />
      <path d="M4 20h40M19 7l-5 13 10 23 10-23-5-13" strokeWidth="1.7" />
    </svg>
  )
}
