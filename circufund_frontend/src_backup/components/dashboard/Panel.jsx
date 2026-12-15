
export default function Panel({ title, subtitle, action, children }) {
  return (
    <section className="card">
      <div className="card-header">
        <div className="card-title">
          <h2>{title}</h2>
          {subtitle ? <span className="small muted">{subtitle}</span> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
