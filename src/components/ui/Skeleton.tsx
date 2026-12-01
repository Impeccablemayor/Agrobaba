/**
 * Loading placeholders shaped like the content they stand in for (Operate guidance: skeletons,
 * not spinners in the middle of content). Screen readers get one "Loading…" announcement.
 */
export function Skeleton({ width = '100%', height = 14, radius = 6 }: { width?: number | string; height?: number; radius?: number }) {
  return <span className="ds-skeleton" style={{ width, height, borderRadius: radius }} aria-hidden="true" />;
}

/** A grid of product-card-shaped placeholders. */
export function CardGridSkeleton({ count = 4, label = 'Loading listings…' }: { count?: number; label?: string }) {
  return (
    <div className="ds-skeleton-grid" role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: count }, (_, i) => (
        <div className="ds-skeleton-card" key={i} aria-hidden="true">
          <div className="ds-skeleton-media" />
          <div className="ds-skeleton-lines">
            <Skeleton width="80%" height={16} />
            <Skeleton width="55%" />
            <Skeleton width="40%" height={20} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Table-row placeholders for admin and account lists. */
export function RowsSkeleton({ rows = 5, label = 'Loading…' }: { rows?: number; label?: string }) {
  return (
    <div className="ds-skeleton-rows" role="status" aria-live="polite">
      <span className="visually-hidden">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div className="ds-skeleton-row" key={i} aria-hidden="true">
          <Skeleton width="28%" />
          <Skeleton width="22%" />
          <Skeleton width="16%" />
          <Skeleton width="12%" />
        </div>
      ))}
    </div>
  );
}
