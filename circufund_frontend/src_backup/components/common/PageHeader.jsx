import { Link } from "react-router-dom";
import { Icon } from "./Icons";

export default function PageHeader({ eyebrow, title, description, actions, crumbs }) {
  return (
    <div className="page-header">
      <div className="titles">
        {crumbs ? (
          <nav className="breadcrumb" aria-label="Breadcrumb">
            {crumbs.map((c, i) => (
              <span key={c.label} className="row-sm">
                {c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}
                {i < crumbs.length - 1 ? <Icon name="chevronRight" size={12} /> : null}
              </span>
            ))}
          </nav>
        ) : eyebrow ? (
          <span className="eyebrow">{eyebrow}</span>
        ) : null}
        <h1>{title}</h1>
        {description ? <p>{description}</p> : null}
      </div>
      {actions ? <div className="row row-wrap">{actions}</div> : null}
    </div>
  );
}
