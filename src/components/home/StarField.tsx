type Star = { left: number; top: number; size: number; delay: string; duration: string; key: number }

/** Deterministic star positions, computed once per count so server and client always agree. */
function makeStars(count: number): Star[] {
  let seed = 7
  const random = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280 }
  return Array.from({ length: count }, (_, i) => ({
    left: random() * 100,
    top: random() * 92,
    size: random() < 0.15 ? 3 : random() < 0.5 ? 2 : 1.5,
    delay: (random() * 6).toFixed(2),
    duration: (4 + random() * 5).toFixed(2),
    key: i,
  }))
}
const STAR_SETS = new Map<number, Star[]>()

/** Slowly twinkling stars for the night sections. */
export function StarField({ count = 46 }: { count?: number }) {
  if (!STAR_SETS.has(count)) STAR_SETS.set(count, makeStars(count))
  const stars = STAR_SETS.get(count) ?? []
  return (
    <div className="starfield" aria-hidden="true">
      {stars.map((star) => (
        <span key={star.key} style={{ left: `${star.left}%`, top: `${star.top}%`, width: star.size, height: star.size, animationDelay: `${star.delay}s`, animationDuration: `${star.duration}s` }} />
      ))}
    </div>
  )
}

/** The paper section rises out of the night in a gentle pointed arch (an echo of the mihrab). */
export function ArchEdge() {
  return (
    <svg className="arch-edge" viewBox="0 0 1440 120" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 120 L0 118 C 420 118 600 64 680 22 Q 720 0 760 22 C 840 64 1020 118 1440 118 L1440 120 Z" />
    </svg>
  )
}
