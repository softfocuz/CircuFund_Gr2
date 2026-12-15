import { forwardRef } from "react";

export function Field({ label, required, hint, error, children, className = "", htmlFor }) {
  return (
    <div className={`field ${className}`}>
      {label ? (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
          {required ? <span className="req">*</span> : null}
        </label>
      ) : null}
      {children}
      {error ? <span className="field-error">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ invalid, className = "", ...props }, ref) {
  return <input ref={ref} className={`input ${invalid ? "input-invalid" : ""} ${className}`} {...props} />;
});

export function Select({ options = [], placeholder, invalid, className = "", ...props }) {
  return (
    <select className={`select ${invalid ? "input-invalid" : ""} ${className}`} {...props}>
      {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
      {options.map((o) => (
        <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
      ))}
    </select>
  );
}

export function Textarea({ invalid, className = "", ...props }) {
  return <textarea className={`textarea ${invalid ? "input-invalid" : ""} ${className}`} {...props} />;
}

export function Checkbox({ label, checked, onChange, ...props }) {
  return (
    <label className="check">
      <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} {...props} />
      <span>{label}</span>
    </label>
  );
}

/** Peso amount input. Value is a peso string ("1500.00"); convert with toCentavos() before sending. */
export function MoneyInput({ invalid, ...props }) {
  return (
    <div className="input-prefix">
      <span>₱</span>
      <input className={`input ${invalid ? "input-invalid" : ""}`} inputMode="decimal" placeholder="0.00" {...props} />
    </div>
  );
}

export function YesNo({ value, onChange, name }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={name}>
      <button type="button" className={value === true ? "active" : ""} onClick={() => onChange(true)} aria-pressed={value === true}>Yes</button>
      <button type="button" className={value === false ? "active" : ""} onClick={() => onChange(false)} aria-pressed={value === false}>No</button>
    </div>
  );
}

export function RadioCards({ options, value, onChange, name }) {
  return (
    <div className="radio-cards" role="radiogroup">
      {options.map((o) => (
        <label key={o.value} className={`radio-card ${value === o.value ? "selected" : ""} ${o.disabled ? "disabled" : ""}`}>
          <input type="radio" name={name} value={o.value} checked={value === o.value} disabled={o.disabled} onChange={() => onChange(o.value)} />
          <span className="stack-sm" style={{ gap: 2 }}>
            <span className="strong">{o.label}</span>
            {o.description ? <span className="small muted">{o.description}</span> : null}
          </span>
        </label>
      ))}
    </div>
  );
}

export function FormError({ message }) {
  if (!message) return null;
  return <div className="form-error" role="alert">{message}</div>;
}
