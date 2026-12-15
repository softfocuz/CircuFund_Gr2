import { useState } from "react";
import { groupService, payoutService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { PAYMENT_METHODS, toOptions } from "../../constants/statuses";
import { formatPeso } from "../../utils/money";
import { formatDate, formatDateTime } from "../../utils/dates";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { Field, FormError, Input, Select } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";

function ReleaseModal({ payout, wallet, onClose }) {
  const toast = useToast();
  const [ref, setRef] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const blocked = wallet?.is_locked
    ? "The group wallet is locked. Unlock the funds first."
    : wallet && wallet.balance < payout.amount
      ? `The wallet has only ${formatPeso(wallet.balance)}. Verify the remaining contributions first.`
      : null;

  async function submit() {
    setBusy(true);
    setError(null);
    try {
      await payoutService.setStatus(payout.id, "completed", { external_reference: ref.trim() || undefined });
      toast.success(`Payout to ${payout.member_name} completed.`);
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title="Complete payout"
      description={`${formatPeso(payout.amount)} to ${payout.member_name} · cycle ${payout.cycle_number}`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-success" onClick={submit} disabled={busy || Boolean(blocked)}>
            {busy ? <span className="spinner" /> : <Icon name="check" size={15} />} Mark as released
          </button>
        </>
      }
    >
      {blocked ? <div className="notice notice-warning"><Icon name="lock" size={16} /><span>{blocked}</span></div> : null}
      <p className="small text-2">Send the payout outside CircuFund first, then enter your transfer reference. The amount is deducted from the group wallet.</p>
      <Field label="Transfer reference no." hint="Not needed for cash">
        <Input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="e.g. GCash ref 1029384756" autoFocus />
      </Field>
      <FormError message={error} />
    </Modal>
  );
}

function ProcessModal({ payout, onClose }) {
  const toast = useToast();
  const [method, setMethod] = useState("gcash");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    try {
      await payoutService.setStatus(payout.id, "processing", { payment_method: method });
      toast.success("Payout moved to processing.");
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      title="Start processing payout"
      description={`${formatPeso(payout.amount)} to ${payout.member_name} · cycle ${payout.cycle_number}`}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : null} Start processing</button>
        </>
      }
    >
      <Field label="How will you send it?">
        <Select options={toOptions(PAYMENT_METHODS)} value={method} onChange={(e) => setMethod(e.target.value)} />
      </Field>
      <p className="small muted">A pending payout transaction is recorded. Complete it once the money is sent.</p>
      <FormError message={error} />
    </Modal>
  );
}

function AddEntryModal({ group, queued, onClose }) {
  const toast = useToast();
  const members = useApi(() => groupService.members(group.id), [group.id], { refreshOnChange: false });
  const candidates = (members.data || []).filter((m) => m.status === "active" && m.participates_paluwagan && !queued.includes(m.member_id));
  const [memberId, setMemberId] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  async function submit() {
    if (!memberId) {
      setError("Choose a member.");
      return;
    }
    setBusy(true);
    try {
      await payoutService.add({ group_id: group.id, member_id: Number(memberId) });
      toast.success("Member added to the end of the queue.");
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <Modal
      open
      title="Add to payout queue"
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy || !candidates.length}>Add</button>
        </>
      }
    >
      {members.loading ? null : candidates.length ? (
        <Field label="Member">
          <Select placeholder="Select a member" options={candidates.map((m) => ({ value: String(m.member_id), label: m.member_name }))} value={memberId} onChange={(e) => setMemberId(e.target.value)} />
        </Field>
      ) : (
        <p className="muted">Every active paluwagan member already has a place in the queue.</p>
      )}
      <FormError message={error} />
    </Modal>
  );
}

/** Payout queue: generate, reorder, process, release and cancel payouts. */
export default function PayoutQueue({ group, wallet, readOnly = false }) {
  const toast = useToast();
  const result = useApi(() => payoutService.forGroup(group.id), [group.id]);
  const [generating, setGenerating] = useState(false);
  const [order, setOrder] = useState("membership");
  const [processing, setProcessing] = useState(null);
  const [releasing, setReleasing] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [adding, setAdding] = useState(false);
  const rows = result.data || [];
  const live = rows.filter((p) => p.status !== "cancelled");
  const canEdit = !readOnly && ["forming", "active"].includes(group.status);
  const nextQueued = live.filter((p) => p.status === "queued").sort((a, b) => a.queue_position - b.queue_position)[0];

  async function move(p, direction) {
    try {
      await payoutService.move(p.id, direction);
    } catch (err) {
      toast.error(err.message);
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <div className="card-title">
          <h2>Payout queue</h2>
          <span className="small muted">{live.filter((p) => p.status === "completed").length} of {group.duration_cycles} payouts released</span>
        </div>
        {canEdit ? (
          live.length === 0 ? (
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setGenerating(true)}><Icon name="list" size={14} /> Generate queue</button>
          ) : live.length < group.duration_cycles ? (
            <button type="button" className="btn btn-sm" onClick={() => setAdding(true)}><Icon name="plus" size={14} /> Add member</button>
          ) : null
        ) : null}
      </div>
      <DataTable
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
        rows={result.data}
        pageSize={12}
        emptyIcon="list"
        emptyTitle="No payout queue yet"
        emptyMessage={canEdit ? "Generate the queue once members have accepted the rules." : "The organizer has not set the payout order."}
        rowClassName={(p) => (p.status === "cancelled" ? "dim" : "")}
        columns={[
          { key: "queue_position", header: "#", render: (p) => <span className="cell-main">{p.status === "cancelled" ? "—" : p.queue_position}</span> },
          { key: "member_name", header: "Member", render: (p) => <div><div className="cell-main">{p.member_name}</div>{p.remarks ? <div className="cell-sub">{p.remarks}</div> : null}</div> },
          { key: "scheduled_date", header: "Scheduled", render: (p) => formatDate(p.scheduled_date) },
          { key: "amount", header: "Amount", align: "right", render: (p) => <span className="amount strong">{formatPeso(p.amount)}</span> },
          {
            key: "status", header: "Status",
            render: (p) => (
              <div>
                <StatusBadge family="payout" status={p.status} />
                {p.processed_at && p.status === "completed" ? <div className="cell-sub">{formatDateTime(p.processed_at)}</div> : null}
              </div>
            ),
          },
          {
            key: "actions", header: "", align: "right",
            render: (p) =>
              !canEdit ? (
                p.reference_no ? <span className="mono tiny">{p.reference_no}</span> : null
              ) : (
                <div className="actions">
                  {p.status === "queued" ? (
                    <>
                      <button type="button" className="btn btn-sm btn-icon" title="Move up" onClick={() => move(p, "up")}><Icon name="arrowUp" size={13} /></button>
                      <button type="button" className="btn btn-sm btn-icon" title="Move down" onClick={() => move(p, "down")}><Icon name="arrowDown" size={13} /></button>
                      {group.status === "active" && nextQueued && nextQueued.id === p.id ? (
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => setProcessing(p)}>Process</button>
                      ) : null}
                    </>
                  ) : null}
                  {p.status === "processing" ? <button type="button" className="btn btn-sm btn-success" onClick={() => setReleasing(p)}>Complete</button> : null}
                  {["queued", "processing"].includes(p.status) ? <button type="button" className="btn btn-sm btn-ghost" onClick={() => setCancelling(p)}>Cancel</button> : null}
                </div>
              ),
          },
        ]}
      />
      <ConfirmDialog
        open={generating}
        title="Generate the payout queue"
        message="Creates one payout per active paluwagan member. You can still move queued payouts up or down."
        confirmLabel="Generate"
        onCancel={() => setGenerating(false)}
        onConfirm={async () => {
          await payoutService.generate(group.id, order);
          toast.success("Payout queue generated.");
          setGenerating(false);
        }}
      >
        <Field label="Order">
          <Select
            value={order}
            onChange={(e) => setOrder(e.target.value)}
            options={[
              { value: "membership", label: "Joining order (first to join is paid first)" },
              { value: "random", label: "Draw lots (random order)" },
            ]}
          />
        </Field>
      </ConfirmDialog>
      <ConfirmDialog
        open={Boolean(cancelling)}
        title="Cancel this payout?"
        message={cancelling ? `The ${formatPeso(cancelling.amount)} payout to ${cancelling.member_name} will be cancelled and the member notified.` : ""}
        confirmLabel="Cancel payout"
        tone="danger"
        reasonLabel="Reason"
        onCancel={() => setCancelling(null)}
        onConfirm={async (remarks) => {
          await payoutService.setStatus(cancelling.id, "cancelled", { remarks });
          toast.success("Payout cancelled.");
          setCancelling(null);
        }}
      />
      {processing ? <ProcessModal payout={processing} onClose={() => setProcessing(null)} /> : null}
      {releasing ? <ReleaseModal payout={releasing} wallet={wallet} onClose={() => setReleasing(null)} /> : null}
      {adding ? <AddEntryModal group={group} queued={live.map((p) => p.member_id)} onClose={() => setAdding(false)} /> : null}
    </section>
  );
}
