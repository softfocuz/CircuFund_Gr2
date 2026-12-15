import { dashboardService } from "../../api/services";
import { useApi } from "../../hooks/useApi";
import { useAuth } from "../../context/AuthContext";
import PageHeader from "../../components/common/PageHeader";
import { AsyncBlock } from "../../components/common/States";

import AdminDashboardPage from "../admin/AdminDashboardPage";
import OrganizerDashboardPage from "../organizer/OrganizerDashboardPage";
import MemberDashboardPage from "../member/MemberDashboardPage";

function greeting() {
  const hour = Number(new Date().toLocaleString("en-PH", { timeZone: "Asia/Manila", hour: "numeric", hour12: false }));
  if (hour < 12) return "Magandang umaga";
  if (hour < 18) return "Magandang hapon";
  return "Magandang gabi";
}

/** Role-aware dashboard used as the home page of every role. */
export default function DashboardPage() {
  const { user } = useAuth();
  const result = useApi(() => dashboardService.summary(), [user.id, user.role]);
  const descriptions = {
    admin: "Monitor accounts, organizer applications, groups and platform activity.",
    organizer: "Review applications, verify payments and manage payouts for your groups.",
    member: "Track your contributions, personal savings and payouts.",
  };
  return (
    <>
      <PageHeader eyebrow={`${greeting()}, ${user.first_name}`} title="Dashboard" description={descriptions[user.role]} />
      <AsyncBlock result={result} loadingLabel="Loading your dashboard…">
        {(data) =>
          user.role === "admin" ? <AdminDashboardPage data={data} /> : user.role === "organizer" ? <OrganizerDashboardPage data={data} /> : <MemberDashboardPage data={data} />
        }
      </AsyncBlock>
    </>
  );
}
