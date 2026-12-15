import { Navigate, useLocation } from "react-router-dom";
import { HOME_BY_ROLE, useAuth } from "../../context/AuthContext";
import { LoadingState } from "../common/States";

/** Route guard: only lets the given role through, otherwise redirects. */
export default function RequireRole({ role, children }) {
  const { user, checking } = useAuth();
  const location = useLocation();
  if (checking) return <LoadingState label="Opening CircuFund…" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== role) return <Navigate to={HOME_BY_ROLE[user.role]} replace />;
  return children;
}
