interface LoadingSpinnerProps {
  message?: string;
}

/** Page/section loading indicator (Leaf & Loam). Prefer the skeletons in `ui/Skeleton` inside lists. */
export function LoadingSpinner({ message = 'Loading…' }: LoadingSpinnerProps) {
  return (
    <div className="ds-loading" role="status" aria-live="polite">
      <span className="ds-spinner" aria-hidden="true"></span>
      <p>{message}</p>
    </div>
  );
}

export function PageLoadingSpinner({ message }: LoadingSpinnerProps) {
  return (
    <div className="section"><div className="container">
      <LoadingSpinner message={message} />
    </div></div>
  );
}
