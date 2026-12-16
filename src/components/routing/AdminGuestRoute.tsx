import { useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { getCurrentUser } from '../../lib/auth';
import { PageLoadingSpinner } from '../LoadingSpinner';

/** Guard for the admin login page. Unlike GuestOnlyRoute, a buyer or seller must still be able
 *  to reach this page and sign in with admin credentials - their existing session should not
 *  block the admin portal. Only an already-signed-in admin is bounced straight to /admin.
 *
 *  Uses a mount-time snapshot to hold the spinner during session restoration ONLY when there was
 *  already an admin session in local storage - guests and non-admin sessions see the form right
 *  away. Post-restoration (and after an in-page login) the redirect is reactive, so an admin who
 *  cold-boots here still lands on /admin once their identity resolves. The redirect destination
 *  (/admin) matches AdminLoginPage's own post-success navigate, so the two cannot disagree. */
export function AdminGuestRoute({ children }: { children: ReactNode }) {
  const { user, phase } = useAuth();
  const [hadAdminOnMount] = useState<boolean>(() => getCurrentUser()?.role === 'admin');

  if (hadAdminOnMount && phase === 'restoring') {
    return <PageLoadingSpinner message="Checking your session…" />;
  }

  if (user?.role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  return <>{children}</>;
}
