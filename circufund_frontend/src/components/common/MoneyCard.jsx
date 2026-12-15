import { Icon } from "./Icons";

/** Glass "bank card" used for wallet and savings balances. */
export default function MoneyCard({ label, amount, caption, footLeft, footRight, locked = false }) {
  return (
    <div className={`money-card ${locked ? "locked" : ""}`}>
      <div className="mc-top">
        <div className="stack-sm" style={{ gap: 4 }}>
          <span className="eyebrow">{label}</span>
          {caption ? <span className="small text-2">{caption}</span> : null}
        </div>
        <div className="row-sm">
          {locked ? <Icon name="lock" size={18} /> : <Icon name="contactless" size={20} />}
          <span className="chip-gold" aria-hidden="true" />
        </div>
      </div>
      <div className="mc-balance">{amount}</div>
      <div className="mc-foot">
        <span>{footLeft}</span>
        <span className="right">{footRight}</span>
      </div>
    </div>
  );
}
