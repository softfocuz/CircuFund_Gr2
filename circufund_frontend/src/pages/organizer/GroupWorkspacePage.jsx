import { useNavigate, useParams } from "react-router-dom";
import { groupService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import PageHeader from "../../components/common/PageHeader";
import Tabs from "../../components/common/Tabs";
import StatusBadge from "../../components/common/StatusBadge";
import { AsyncBlock } from "../../components/common/States";
import GroupDetails from "../../components/organizer/GroupDetails";
import GroupMembers from "../../components/organizer/GroupMembers";
import ApplicationsReview from "../../components/organizer/ApplicationsReview";
import GroupRulesForm from "../../components/organizer/GroupRulesForm";
import GroupWallet from "../../components/organizer/GroupWallet";
import PaymentsReview from "../../components/organizer/PaymentsReview";

/**
 * One group's workspace. Organizers manage it; the System Administrator opens the
 * same screens read-only (readOnly) to monitor the group.
 */
export default function GroupWorkspacePage({ readOnly = false }) {
  const { groupId, tab = "overview" } = useParams();
  const navigate = useNavigate();
  const base = readOnly ? "/admin/groups" : "/organizer/groups";
  const result = useApi(() => groupService.get(groupId), [groupId]);
  const g = result.data;

  const tabs = [
    { key: "overview", label: "Overview" },
    { key: "members", label: "Members", count: g ? g.member_count : undefined },
    { key: "applications", label: "Applications", count: g && g.pending_applications ? g.pending_applications : undefined },
    { key: "rules", label: "Rules" },
    { key: "wallet", label: "Wallet & payouts" },
    ...(readOnly ? [] : [{ key: "payments", label: "Payments & requests" }]),
  ];

  return (
    <>
      <PageHeader
        crumbs={[{ label: readOnly ? "Paluwagan groups" : "My groups", to: base }, { label: g ? g.name : "Group" }]}
        title={g ? g.name : "Group"}
        description={g ? `${g.location_city}, ${g.location_province} · organized by ${g.organizer_display_name}` : undefined}
        actions={g ? <StatusBadge family="group" status={g.status} /> : null}
      />
      <Tabs tabs={tabs} active={tab} onChange={(key) => navigate(`${base}/${groupId}${key === "overview" ? "" : `/${key}`}`)} />
      <AsyncBlock result={result} loadingLabel="Loading group…">
        {(group) => (
          <>
            {tab === "overview" ? <GroupDetails group={group} readOnly={readOnly} /> : null}
            {tab === "members" ? <GroupMembers group={group} readOnly={readOnly} /> : null}
            {tab === "applications" ? <ApplicationsReview group={group} readOnly={readOnly} /> : null}
            {tab === "rules" ? <GroupRulesForm group={group} readOnly={readOnly} /> : null}
            {tab === "wallet" ? <GroupWallet group={group} readOnly={readOnly} /> : null}
            {tab === "payments" && !readOnly ? <PaymentsReview groupId={group.id} embedded /> : null}
          </>
        )}
      </AsyncBlock>
    </>
  );
}
