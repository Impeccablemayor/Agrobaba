/**
 * Pagination for 0-based pages (matches the Spring `Page` responses the API returns).
 * Replaces the per-page "Previous / Page x of y / Next" markup with one accessible control.
 */
export function Pagination({
  page,
  totalPages,
  onChange,
  totalItems,
  itemLabel = 'items',
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  totalItems?: number;
  itemLabel?: string;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav className="ds-pagination" aria-label="Pagination">
      <button type="button" className="btn-outline btn-sm" disabled={page <= 0} onClick={() => onChange(page - 1)}>
        <i className="fa-solid fa-chevron-left" aria-hidden="true"></i> Previous
      </button>
      <p className="ds-pagination-status" aria-live="polite">
        Page {page + 1} of {totalPages}
        {typeof totalItems === 'number' && <span> · {totalItems.toLocaleString('en-NG')} {itemLabel}</span>}
      </p>
      <button type="button" className="btn-outline btn-sm" disabled={page >= totalPages - 1} onClick={() => onChange(page + 1)}>
        Next <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
      </button>
    </nav>
  );
}
