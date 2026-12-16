/**
 * A template re-mounts on every navigation (unlike the layout), so its CSS entrance
 * animation plays each time you move between sections. Kept tiny: 220ms, 6px rise.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>
}
