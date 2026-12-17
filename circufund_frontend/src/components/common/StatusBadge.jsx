import { statusInfo } from "../../constants/statuses";

export default function StatusBadge({ family, status, label }) {
  const info = statusInfo(family, status);
  return <span className={`badge badge-${info.tone}`}>{label || info.label}</span>;
}
