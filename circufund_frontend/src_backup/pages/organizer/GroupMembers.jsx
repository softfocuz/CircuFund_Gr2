import { useState } from "react";
import { applicationService, groupService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useToast } from "../../context/ToastContext";
import { MEMBERSHIP_STATUS, toOptions } from "../../constants/statuses";
import { formatDate } from "../../utils/dates";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import SearchEngine, { matchesSearch } from "../../components/common/SearchEngine";
import FilterBar, { applyFilters } from "../../components/common/Filter";
import { AsyncBlock } from "../../components/common/States";
import { Checkbox, Field, FormError, Input } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import MemberDetails from "../../components/member/MemberDetails";

function MemberModal({ group, membership, onClose }) {
  // The member's full profile comes from their most recent application to this group.
  const result = useApi(async () => {
    const apps = await applicationService.list({ group_id: group.id });
    const latest = apps.filter((a) => a.applicant_id === membership.member_id).sort((a, b) => b.id - a.id)[0];
    if (!latest) return { user: { ...membership.member, role: "member" }, member_profile: null };
    const detail = await applicationService.get(latest.id);
    return { user: detail.applicant, member_profile: detail.member_profile };
  }, [membership.id], { refreshOnChange: false });
  return (
    <Modal open size="lg" title="Member details" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <AsyncBlock result={result}>{(d) => <MemberDetails user={d.user} memberProfile={d.member_profile} membership={membership} />}</AsyncBlock>
    </Modal>
  );
}

function InviteModal({ group, onClose }) {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [savings, setSavings] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email.trim()) {
      setError("Enter the member's email address.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await groupService.invite(group.id, email.trim(), savings);
      toast.success("Invitation sent. The member must accept the rules to join.");
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      title="Invite a member"
      description="Invite a registered CircuFund member by email. They join after reviewing and accepting the group rules."
      onClose={onClose}
      busy={busy}
      footer={<><button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button><button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : <Icon name="mail" size={15} />} Send invitation</button></>}
    >
      <Field label="Member's email address" required>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="member@example.com" autoFocus />
      </Field>
      {group.allows_savings ? <Checkbox checked={savings} onChange={setSavings} label="Also open personal savings for this member" /> : null}
      <FormError message={error} />
    </Modal>
  );
}

/** Members of a group: view details, invite, remove. */
export default function GroupMembers({ group, readOnly = false }) {
  const toast = useToast();
  const result = useApi(() => groupService.members(group.id), [group.id]);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ status: "" });
  const [viewing, setViewing] = useState(null);
  const [inviting, setInviting] = useState(false);
  const [removing, setRemoving] = useState(null);
  const canEdit = !readOnly && group.status === "forming";
  const rows = applyFilters(result.data || [], filters).filter((m) => matchesSearch(m, search, ["member_name", (m) => m.member.email]));

  return (
    <section className="card">
      <div className="card-header">
        <div className="card-title">
          <h2>Members</h2>
          <span className="small muted">{group.member_count} of {group.max_members} paluwagan slots taken</span>
        </div>
        {canEdit ? <button type="button" className="btn btn-primary btn-sm" onClick={() => setInviting(true)} disabled={group.open_slots === 0}><Icon name="mail" size={14} /> Invite member</button> : null}
      </div>
      <div className="toolbar">
        <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search name or email" />
        <FilterBar values={filters} onChange={setFilters} filters={[{ key: "status", label: "All statuses", options: toOptions(MEMBERSHIP_STATUS) }]} />
      </div>
      <DataTable
        loading={result.loading}
        error={result.error}
        onRetry={result.reload}
        rows={result.data ? rows : null}
        onRowClick={setViewing}
        initialSort={{ key: "payout_position", dir: "asc" }}
        emptyIcon="users"
        emptyTitle="No members yet"
        emptyMessage="Approve applications or invite members to fill the group."
        columns={[
          { key: "member_name", header: "Member", sortable: true, render: (m) => <div><div className="cell-main">{m.member_name}</div><div className="cell-sub">{m.member.email} · {m.member.phone}</div></div> },
          { key: "participation", header: "Participation", render: (m) => <div className="row-sm">{m.participates_paluwagan ? <span className="chip chip-accent">Paluwagan</span> : null}{m.participates_savings ? <span className="chip">Savings</span> : null}</div> },
          { key: "joined_via", header: "Joined via", render: (m) => (m.joined_via === "invitation" ? "Invitation" : "Application") },
          { key: "payout_position", header: "Payout #", sortable: true, sortValue: (m) => m.payout_position ?? 999, render: (m) => (m.payout_position ? `#${m.payout_position}` : "—") },
          { key: "created_at", header: "Added", sortable: true, render: (m) => formatDate(m.created_at) },
          { key: "status", header: "Status", sortable: true, render: (m) => <StatusBadge family="membership" status={m.status} label={m.status === "awaiting_acceptance" ? "Awaiting rule acceptance" : undefined} /> },
          {
            key: "actions", header: "", align: "right",
            render: (m) => (
              <div className="actions" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="btn btn-sm" onClick={() => setViewing(m)}><Icon name="eye" size={14} /></button>
                {canEdit && ["active", "awaiting_acceptance"].includes(m.status) ? (
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => setRemoving(m)}>Remove</button>
                ) : null}
              </div>
            ),
          },
        ]}
      />
      {!readOnly && group.status !== "forming" ? <p className="tiny muted mt">Members cannot be added or removed after the paluwagan has started.</p> : null}
      {viewing ? <MemberModal group={group} membership={viewing} onClose={() => setViewing(null)} /> : null}
      {inviting ? <InviteModal group={group} onClose={() => setInviting(false)} /> : null}
      <ConfirmDialog
        open={Boolean(removing)}
        title="Remove member?"
        message={removing ? `${removing.member_name} will be removed from "${group.name}" and notified. Their queued payout, if any, is cancelled.` : ""}
        confirmLabel="Remove member"
        tone="danger"
        reasonLabel="Reason (sent to the member)"
        onCancel={() => setRemoving(null)}
        onConfirm={async (reason) => {
          await groupService.removeMember(group.id, removing.id, reason);
          toast.success("Member removed.");
          setRemoving(null);
        }}
      />
    </section>
  );
}
