/**
 * A scholar's "avatar": the first letter of their Arabic name in Ruq'ah inside a ring
 * (Instagram/YouTube-style identity without photographs, which these sources never have).
 */
export function Monogram({ arabicName, name, size = 'md' }: { arabicName?: string | null; name: string; size?: 'sm' | 'md' | 'lg' | 'xl' }) {
  const arabic = (arabicName ?? '').replace(/^(?:ابن|أبو|ابو|أبي|الإمام|الامام)\s+/, '').replace(/^ال/, '').trim()
  const letter = arabic ? arabic.charAt(0) : name.replace(/^(?:ibn|abu|al-|imam)\s*/i, '').charAt(0).toUpperCase()
  return (
    <span className={`monogram monogram-${size}`} aria-hidden="true" lang={arabic ? 'ar' : undefined}>
      <span>{letter}</span>
    </span>
  )
}
