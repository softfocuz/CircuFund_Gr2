import { Icon } from "./Icons";

export function LoadingState({ label = "Loading…", compact = false }) {
  return (
    <div className="state" style={compact ? { padding: "24px 12px" } : undefined} role="status">
      <span className="spinner spinner-lg" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ icon = "inbox", title = "Nothing here yet", message, action }) {
  return (
    <div className="state">
      <div className="state-icon"><Icon name={icon} size={22} /></div>
      <h3>{title}</h3>
      {message ? <p style={{ maxWidth: 420 }}>{message}</p> : null}
      {action || null}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = "Couldn't load this" }) {
  return (
    <div className="state state-error" role="alert">
      <div className="state-icon"><Icon name="alert" size={22} /></div>
      <h3>{title}</h3>
      <p style={{ maxWidth: 440 }}>{error?.message || "Something went wrong while loading."}</p>
      {onRetry ? (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          <Icon name="refresh" size={14} /> Try again
        </button>
      ) : null}
    </div>
  );
}

/** Render loading / error / content for a useApi() result. */
export function AsyncBlock({ result, children, loadingLabel, compact }) {
  if (result.loading && !result.data) return <LoadingState label={loadingLabel} compact={compact} />;
  if (result.error && !result.data) return <ErrorState error={result.error} onRetry={result.reload} />;
  if (!result.data) return null;
  return children(result.data);
}
