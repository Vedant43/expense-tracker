interface QueryStatusProps {
  error: Error | null;
  onRetry: () => void;
}

/** Shown while something loads, or when it could not be loaded. */
export function QueryStatus({ error, onRetry }: QueryStatusProps) {
  if (!error) return <p className="muted">Loading…</p>;
  return (
    <div className="form">
      <p className="problem" role="alert">
        {error.message}
      </p>
      <button className="button" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
