import { useEffect, useState } from "react";
import Modal from "./Modal";
import { Field, Textarea } from "./FormFields";
import { Icon } from "./Icons";

/**
 * Confirmation dialog for important actions.
 * If `reasonLabel` is set, the user must type a reason, which is passed to onConfirm(reason).
 * onConfirm may return a promise; errors are shown inside the dialog.
 */
export default function ConfirmDialog({
  open, title, message, confirmLabel = "Confirm", tone = "primary", onConfirm, onCancel,
  reasonLabel, reasonRequired = true, reasonPlaceholder, children,
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setReason("");
      setError(null);
      setBusy(false);
    }
  }, [open]);

  async function confirm() {
    if (reasonLabel && reasonRequired && !reason.trim()) {
      setError("Please enter a reason.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setBusy(false);
    }
  }

  const btnClass = tone === "danger" ? "btn btn-danger" : tone === "success" ? "btn btn-success" : "btn btn-primary";
  return (
    <Modal
      open={open}
      title={title}
      onClose={onCancel}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className={btnClass} onClick={confirm} disabled={busy}>
            {busy ? <span className="spinner" /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      {message ? <p className="text-2">{message}</p> : null}
      {children}
      {reasonLabel ? (
        <Field label={reasonLabel} required={reasonRequired}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={reasonPlaceholder} rows={3} autoFocus />
        </Field>
      ) : null}
      {error ? (
        <div className="form-error"><Icon name="alert" size={16} /> <span>{error}</span></div>
      ) : null}
    </Modal>
  );
}
