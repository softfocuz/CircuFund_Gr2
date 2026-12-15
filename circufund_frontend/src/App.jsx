import { Route, Routes } from "react-router-dom";
import AppShell from "./components/layout/AppShell";
import RequireRole from "./components/layout/RequireRole";

// Public pages
import LandingPage from "./pages/public/LandingPage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import NotFoundPage from "./pages/shared/NotFoundPage";

// Pages used by every role
import DashboardPage from "./pages/shared/DashboardPage";
import NotificationsPage from "./pages/shared/NotificationsPage";
import ProfilePage from "./pages/shared/ProfilePage";
import TransactionsPage from "./pages/shared/TransactionsPage";
import GuidePage from "./pages/shared/GuidePage";

// Member pages
import BrowseGroupsPage from "./pages/member/BrowseGroupsPage";
import ApplicationFormPage from "./pages/member/ApplicationFormPage";
import ApplicationsPage from "./pages/member/ApplicationsPage";
import MyGroupsPage from "./pages/member/MyGroupsPage";
import GroupDetailPage from "./pages/member/GroupDetailPage";
import PaymentsPage from "./pages/member/PaymentsPage";
import SavingsPage from "./pages/member/SavingsPage";
import BecomeOrganizerPage from "./pages/member/BecomeOrganizerPage";

// Organizer pages
import OrganizerGroupsPage from "./pages/organizer/OrganizerGroupsPage";
import GroupWorkspacePage from "./pages/organizer/GroupWorkspacePage";
import PaymentsReviewPage from "./pages/organizer/PaymentsReviewPage";

// Administrator pages
import UsersPage from "./pages/admin/UsersPage";
import OrganizerApplicationsPage from "./pages/admin/OrganizerApplicationsPage";
import GroupsMonitorPage from "./pages/admin/GroupsMonitorPage";
import ActivityLogPage from "./pages/admin/ActivityLogPage";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route path="/admin" element={<RequireRole role="admin"><AppShell /></RequireRole>}>
        <Route index element={<DashboardPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="organizer-applications" element={<OrganizerApplicationsPage />} />
        <Route path="groups" element={<GroupsMonitorPage />} />
        <Route path="groups/:groupId/:tab?" element={<GroupWorkspacePage readOnly />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="activity" element={<ActivityLogPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>

      <Route path="/organizer" element={<RequireRole role="organizer"><AppShell /></RequireRole>}>
        <Route index element={<DashboardPage />} />
        <Route path="groups" element={<OrganizerGroupsPage />} />
        <Route path="groups/:groupId/:tab?" element={<GroupWorkspacePage />} />
        <Route path="payments" element={<PaymentsReviewPage />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="guide" element={<GuidePage />} />
      </Route>

      <Route path="/member" element={<RequireRole role="member"><AppShell /></RequireRole>}>
        <Route index element={<DashboardPage />} />
        <Route path="browse" element={<BrowseGroupsPage />} />
        <Route path="apply/:groupId" element={<ApplicationFormPage />} />
        <Route path="applications" element={<ApplicationsPage />} />
        <Route path="groups" element={<MyGroupsPage />} />
        <Route path="groups/:groupId" element={<GroupDetailPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="savings" element={<SavingsPage />} />
        <Route path="transactions" element={<TransactionsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="become-organizer" element={<BecomeOrganizerPage />} />
        <Route path="guide" element={<GuidePage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
