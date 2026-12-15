import { statusInfo } from "../../constants/statuses";

/** Coloured status pill. `family` picks the status vocabulary (application, payment, payout, ...). */
export default function StatusBadge({ family, status, label }) {
  const info = statusInfo(family, status);
  return <span className={`badge badge-${info.tone}`}>{label || info.label}</span>;
}
