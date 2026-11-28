export function PageLoadingSkeleton() {
  return (
    <section className="page-shell" aria-busy="true" aria-labelledby="loading-heading">
      <h1 id="loading-heading" className="sr-only">Loading</h1>
      <div className="skeleton skeleton-kicker" />
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-copy" />
      <div className="skeleton-list">
        {Array.from({ length: 3 }, (_, index) => <div key={index} className="skeleton skeleton-card" />)}
      </div>
    </section>
  )
}
