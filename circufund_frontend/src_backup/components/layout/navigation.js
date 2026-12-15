// Sidebar navigation for each role. Used by sidebar.jsx and the quick search in float_bar.jsx.

export const NAVIGATION = {
  admin: [
    { section: "Overview", items: [{ to: "/admin", label: "Dashboard", icon: "dashboard", end: true }] },
    {
      section: "Management",
      items: [
        { to: "/admin/users", label: "Users & accounts", icon: "users" },
        { to: "/admin/organizer-applications", label: "Organizer applications", icon: "shield", badge: "pending_organizer_applications" },
        { to: "/admin/groups", label: "Paluwagan groups", icon: "group" },
        { to: "/admin/transactions", label: "Transaction records", icon: "receipt" },
        { to: "/admin/activity", label: "System activity", icon: "activity" },
      ],
    },
    {
      section: "Account",
      items: [
        { to: "/admin/notifications", label: "Notifications", icon: "bell" },
        { to: "/admin/profile", label: "My profile", icon: "user" },
      ],
    },
  ],
  organizer: [
    { section: "Overview", items: [{ to: "/organizer", label: "Dashboard", icon: "dashboard", end: true }] },
    {
      section: "Paluwagan",
      items: [
        { to: "/organizer/groups", label: "My groups", icon: "group", badge: "pending_applications" },
        { to: "/organizer/payments", label: "Payments & requests", icon: "coins", badge: "pending_payments" },
        { to: "/organizer/transactions", label: "Transaction records", icon: "receipt" },
      ],
    },
    {
      section: "Account",
      items: [
        { to: "/organizer/notifications", label: "Notifications", icon: "bell" },
        { to: "/organizer/profile", label: "My profile", icon: "user" },
        { to: "/organizer/guide", label: "Organizer guide", icon: "book" },
      ],
    },
  ],
  member: [
    { section: "Overview", items: [{ to: "/member", label: "Dashboard", icon: "dashboard", end: true }] },
    {
      section: "Paluwagan",
      items: [
        { to: "/member/browse", label: "Browse groups", icon: "search" },
        { to: "/member/groups", label: "My groups", icon: "group", badge: "awaiting_acceptance" },
        { to: "/member/applications", label: "Applications", icon: "file" },
        { to: "/member/payments", label: "Payments", icon: "card" },
        { to: "/member/savings", label: "Personal savings", icon: "savings" },
        { to: "/member/transactions", label: "Transaction history", icon: "receipt" },
      ],
    },
    {
      section: "Account",
      items: [
        { to: "/member/notifications", label: "Notifications", icon: "bell" },
        { to: "/member/profile", label: "My profile", icon: "user" },
        { to: "/member/become-organizer", label: "Become an organizer", icon: "shield" },
        { to: "/member/guide", label: "User guide", icon: "book" },
      ],
    },
  ],
};

export function flatNavigation(role) {
  return (NAVIGATION[role] || []).flatMap((s) => s.items);
}
