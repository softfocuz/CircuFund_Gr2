import { useEffect, useState } from "react";
import { adminUserService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { ACCOUNT_STATUS, ROLES, toOptions } from "../../constants/statuses";
import { formatDate, formatDateTime } from "../../utils/dates";
import { isEmail, isPhMobile, passwordProblems } from "../../utils/validators";
import PageHeader from "../../components/common/PageHeader";
import DataTable from "../../components/common/DataTable";
import StatusBadge from "../../components/common/StatusBadge";
import Modal from "../../components/common/Modal";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import SearchEngine from "../../components/common/SearchEngine";
import FilterBar from "../../components/common/Filter";
import StatCard from "../../components/common/StatCard";
import { AsyncBlock } from "../../components/common/States";
import { Field, FormError, Input, Select } from "../../components/common/FormFields";
import { Icon } from "../../components/common/Icons";
import { initials } from "../../components/layout/Sidebar";
import PersonalInfoFields, { EMPTY_PERSONAL, pickPersonal } from "../../components/member/PersonalInfoFields";
import { idTypeLabel, maskId } from "../../components/member/IdDocumentFields";
import { addressOf } from "../../components/member/MemberDetails";

function UserFormModal({ open, user, onClose }) {
  const toast = useToast();
  const editing = Boolean(user);
  const [account, setAccount] = useState({ email: "", password: "", role: "member" });
  const [personal, setPersonal] = useState(EMPTY_PERSONAL);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setError(null);
    setBusy(false);
    setAccount(user ? { email: user.email, password: "", role: user.role } : { email: "", password: "", role: "member" });
    setPersonal(user ? pickPersonal(user) : { ...EMPTY_PERSONAL, nationality: "Filipino" });
  }, [open, user]);

  async function submit() {
    const found = {};
    if (!isEmail(account.email)) found.email = "Enter a valid email address.";
    if (!editing) {
      const problems = passwordProblems(account.password);
      if (problems.length) found.password = `Needs ${problems.join(", ")}.`;
    }
    ["first_name", "last_name", "city", "province"].forEach((f) => {
      if (!String(personal[f] || "").trim()) found[f] = "Required.";
    });
    if (!isPhMobile(personal.phone)) found.phone = "Use 09XXXXXXXXX or +639XXXXXXXXX.";
    setErrors(found);
    if (Object.keys(found).length) {
      setError("Please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    setError(null);
    const payload = { ...personal, email: account.email.trim(), role: account.role };
    try {
      if (editing) await adminUserService.update(user.id, payload);
      else await adminUserService.create({ ...payload, password: account.password });
      toast.success(editing ? "Account updated." : "Account created.");
      onClose();
    } catch (err) {
      setError(err.message);
      setErrors(err.details || {});
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      size="lg"
      title={editing ? `Edit ${user.full_name}` : "Create an account"}
      description={editing ? "Update account and personal details." : "Accounts you create are active right away."}
      onClose={onClose}
      busy={busy}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : null} {editing ? "Save changes" : "Create account"}</button>
        </>
      }
    >
      <div className="form-grid form-grid-3">
        <Field label="Email" required error={errors.email}>
          <Input type="email" value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} invalid={errors.email} />
        </Field>
        {editing ? null : (
          <Field label="Temporary password" required error={errors.password} hint="8+ characters with a letter and a number">
            <Input type="text" value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} invalid={errors.password} />
          </Field>
        )}
        <Field label="Role" required>
          <Select options={toOptions(ROLES)} value={account.role} onChange={(e) => setAccount({ ...account, role: e.target.value })} />
        </Field>
      </div>
      <PersonalInfoFields values={personal} onChange={setPersonal} errors={errors} />
      <FormError message={error} />
    </Modal>
  );
}

function UserDetailModal({ id, onClose }) {
  const result = useApi(() => adminUserService.get(id), [id]);
  return (
    <Modal open size="lg" title="Account details" onClose={onClose} footer={<button type="button" className="btn" onClick={onClose}>Close</button>}>
      <AsyncBlock result={result}>
        {(d) => (
          <div className="stack">
            <div className="row">
              <span className="avatar avatar-lg">{initials(d.user.full_name)}</span>
              <div className="stack-sm" style={{ gap: 2 }}>
                <h3>{d.user.full_name}</h3>
                <span className="small muted">{d.user.email} · {d.user.phone}</span>
              </div>
              <span className="grow" />
              <StatusBadge family="account" status={d.user.status} />
            </div>
            {d.user.status_reason ? <div className="notice notice-warning"><Icon name="alert" size={16} /><span>{d.user.status_reason}</span></div> : null}
            <dl className="dl dl-3">
              <div><dt>Role</dt><dd>{ROLES[d.user.role]}</dd></div>
              <div><dt>Birth date</dt><dd>{formatDate(d.user.birth_date)}</dd></div>
              <div><dt>Sex</dt><dd className="capitalize">{d.user.sex || "—"}</dd></div>
              <div className="full"><dt>Address</dt><dd>{addressOf(d.user)}</dd></div>
              <div><dt>Registered</dt><dd>{formatDateTime(d.user.created_at)}</dd></div>
              <div><dt>Last sign-in</dt><dd>{formatDateTime(d.user.last_login_at)}</dd></div>
              {d.organizer_profile ? <div><dt>Organizer application</dt><dd><StatusBadge family="organizer_application" status={d.organizer_profile.application_status} /></dd></div> : null}
            </dl>
            <h3>Valid IDs</h3>
            {d.identity_documents.length ? (
              <div className="stack-sm">
                {d.identity_documents.map((doc) => (
                  <div key={doc.id} className="list-item">
                    <Icon name="card" size={16} />
                    <span className="grow">{idTypeLabel(doc)} · <span className="mono">{maskId(doc.id_number)}</span></span>
                    <StatusBadge family="verification" status={doc.verification_status} />
                  </div>
                ))}
              </div>
            ) : <p className="small muted">No IDs on file.</p>}
            <h3>Groups</h3>
            {d.memberships.length || d.groups_organized.length ? (
              <div className="stack-sm">
                {d.groups_organized.map((g) => (
                  <div key={`o${g.id}`} className="list-item"><Icon name="group" size={16} /><span className="grow">{g.name}</span><span className="chip chip-accent">Organizer</span><StatusBadge family="group" status={g.status} /></div>
                ))}
                {d.memberships.map((m) => (
                  <div key={`m${m.id}`} className="list-item"><Icon name="users" size={16} /><span className="grow">{m.group_name}</span><StatusBadge family="membership" status={m.status} /></div>
                ))}
              </div>
            ) : <p className="small muted">Not part of any group.</p>}
          </div>
        )}
      </AsyncBlock>
    </Modal>
  );
}

/** System Administrator: manage every account (create, view, edit, change status, delete). */
export default function UsersPage() {
  const toast = useToast();
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ role: "", status: "" });
  const result = useApi(() => adminUserService.list({ search, ...filters }), [search, filters.role, filters.status]);
  const [form, setForm] = useState({ open: false, user: null });
  const [viewing, setViewing] = useState(null);
  const [statusChange, setStatusChange] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const all = result.data || [];

  return (
    <>
      <PageHeader
        eyebrow="Administration"
        title="Users"
        description="Every Member, Organizer and System Administrator account on CircuFund."
        actions={<button type="button" className="btn btn-primary" onClick={() => setForm({ open: true, user: null })}><Icon name="plus" size={15} /> Create account</button>}
      />
      <div className="grid grid-4" style={{ marginBottom: 20 }}>
        <StatCard label="Accounts in view" value={all.length} icon="users" />
        <StatCard label="Members" value={all.filter((u) => u.role === "member").length} icon="user" tone="info" />
        <StatCard label="Organizers" value={all.filter((u) => u.role === "organizer").length} icon="group" tone="success" />
        <StatCard label="Suspended / deactivated" value={all.filter((u) => u.status !== "active").length} icon="alert" tone="warning" />
      </div>
      <section className="card">
        <div className="toolbar">
          <SearchEngine className="search" value={search} onChange={setSearch} placeholder="Search name, email, phone or city" />
          <FilterBar
            values={filters}
            onChange={setFilters}
            filters={[
              { key: "role", label: "All roles", options: toOptions(ROLES) },
              { key: "status", label: "All statuses", options: toOptions(ACCOUNT_STATUS) },
            ]}
          />
        </div>
        <DataTable
          loading={result.loading}
          error={result.error}
          onRetry={result.reload}
          rows={result.data}
          onRowClick={(u) => setViewing(u.id)}
          initialSort={{ key: "created_at", dir: "desc" }}
          emptyIcon="users"
          emptyTitle="No accounts found"
          columns={[
            {
              key: "full_name", header: "Name", sortable: true,
              render: (u) => (
                <div className="row-sm">
                  <span className="avatar">{initials(u.full_name)}</span>
                  <div><div className="cell-main">{u.full_name}{u.id === me.id ? " (you)" : ""}</div><div className="cell-sub">{u.email}</div></div>
                </div>
              ),
            },
            { key: "role", header: "Role", sortable: true, render: (u) => <span className="chip">{ROLES[u.role]}</span> },
            { key: "city", header: "Location", sortable: true, render: (u) => `${u.city}, ${u.province}` },
            { key: "memberships", header: "Groups", sortable: true, render: (u) => (u.role === "organizer" ? `${u.groups_organized} organized` : `${u.memberships} joined`) },
            { key: "created_at", header: "Registered", sortable: true, render: (u) => formatDate(u.created_at) },
            { key: "status", header: "Status", sortable: true, render: (u) => <StatusBadge family="account" status={u.status} /> },
            {
              key: "actions", header: "", align: "right",
              render: (u) => (
                <div className="actions" onClick={(e) => e.stopPropagation()}>
                  <button type="button" className="btn btn-sm btn-icon" title="Edit" onClick={() => setForm({ open: true, user: u })}><Icon name="edit" size={13} /></button>
                  {u.id !== me.id ? (
                    <>
                      {u.status === "active" ? (
                        <button type="button" className="btn btn-sm" onClick={() => setStatusChange({ user: u, status: "suspended" })}>Suspend</button>
                      ) : (
                        <button type="button" className="btn btn-sm btn-success" onClick={() => setStatusChange({ user: u, status: "active" })}>Activate</button>
                      )}
                      {u.status !== "deactivated" ? (
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setStatusChange({ user: u, status: "deactivated" })}>Deactivate</button>
                      ) : null}
                      <button type="button" className="btn btn-sm btn-icon btn-danger" title="Delete" onClick={() => setDeleting(u)}><Icon name="trash" size={13} /></button>
                    </>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
      </section>
      <UserFormModal open={form.open} user={form.user} onClose={() => setForm({ open: false, user: null })} />
      {viewing ? <UserDetailModal id={viewing} onClose={() => setViewing(null)} /> : null}
      <ConfirmDialog
        open={Boolean(statusChange)}
        title={statusChange ? `${statusChange.status === "active" ? "Activate" : statusChange.status === "suspended" ? "Suspend" : "Deactivate"} ${statusChange.user.full_name}?` : ""}
        message={
          statusChange?.status === "active"
            ? "The user can sign in again."
            : "The user can no longer sign in or act on CircuFund. Their records are kept."
        }
        confirmLabel={statusChange ? `${statusChange.status === "active" ? "Activate" : statusChange.status === "suspended" ? "Suspend" : "Deactivate"} account` : ""}
        tone={statusChange?.status === "active" ? "success" : "danger"}
        reasonLabel={statusChange && statusChange.status !== "active" ? "Reason" : undefined}
        onCancel={() => setStatusChange(null)}
        onConfirm={async (reason) => {
          await adminUserService.setStatus(statusChange.user.id, statusChange.status, reason || undefined);
          toast.success("Account status updated.");
          setStatusChange(null);
        }}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        title={deleting ? `Delete ${deleting.full_name}?` : ""}
        message="The account is removed permanently. Accounts with group or financial records cannot be deleted; deactivate them instead."
        confirmLabel="Delete permanently"
        tone="danger"
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          await adminUserService.remove(deleting.id);
          toast.success("Account deleted.");
          setDeleting(null);
        }}
      />
    </>
  );
}
