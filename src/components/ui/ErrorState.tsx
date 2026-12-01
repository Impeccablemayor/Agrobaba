/**
 * Error state for a failed load: says what failed and offers the recovery.
 * Never show an empty list when the request failed — that hides the problem (audit finding, Logistics).
 */
export function ErrorState({
  title = 'This couldn’t load',
  message = 'Check your connection and try again.',
  onRetry,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="ds-error" role="alert">
      <span className="ds-error-icon" aria-hidden="true"><i className="fa-solid fa-triangle-exclamation"></i></span>
      <div className="ds-error-body">
        <p className="ds-error-title">{title}</p>
        <p className="ds-error-text">{message}</p>
      </div>
      {onRetry && (
        <button type="button" className="btn-outline btn-sm" onClick={onRetry}>
          <i className="fa-solid fa-rotate-right" aria-hidden="true"></i> Try again
        </button>
      )}
    </div>
  );
}
