export function ListSkeleton({ label }: { label: string }) {
  return (
    <section className="page-width app-page loading-page" aria-busy="true" aria-label={label}>
      <span className="visually-hidden">{label}…</span>
      <div className="loading-heading">
        <div className="skeleton skeleton-tag" />
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-byline" />
      </div>
      <div className="project-grid">{Array.from({ length: 6 }, (_, index) => <div className="skeleton skeleton-card" key={index} />)}</div>
    </section>
  );
}
