import { Navigate, useLocation } from 'react-router';
import { useAuth } from '../auth/AuthContext';

export default function RequireAuth({ role, children }) {
  const { user, ready } = useAuth();
  const location = useLocation();

  if (!ready) {
    return <p>Loading…</p>;
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (role && user.role !== role) {
    return <p className="alert alert-error">Only an admin can see this page.</p>;
  }
  return children;
}
