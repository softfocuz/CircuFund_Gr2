import { Link } from "react-router-dom";
import { useAuth, HOME_BY_ROLE } from "../../context/AuthContext";
import { EmptyState } from "../../components/common/States";

export default function NotFoundPage() {
  const { user } = useAuth();
  return (
    <div className="card" style={{ maxWidth: 560, margin: "10vh auto" }}>
      <EmptyState
        icon="alert"
        title="Page not found"
        message="The page you opened does not exist or you do not have access to it."
        action={<Link className="btn btn-primary" to={user ? HOME_BY_ROLE[user.role] : "/login"}>Go to dashboard</Link>}
      />
    </div>
  );
}
