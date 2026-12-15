import { Icon } from "./Icons";

export default function StatCard({ label, value, hint, icon = "coins", tone = "accent" }) {
  return (
    <div className="card stat">
      <div className="stat-top">
        <span className="eyebrow">{label}</span>
        <span className={`stat-icon ${tone === "accent" ? "" : tone}`}><Icon name={icon} size={17} /></span>
      </div>
      <div className="stat-value">{value}</div>
      {hint ? <div className="stat-hint">{hint}</div> : null}
    </div>
  );
}
