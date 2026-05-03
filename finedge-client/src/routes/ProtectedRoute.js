import { Navigate, useLocation } from 'react-router-dom';

import AppLoader from 'components/common/AppLoader';
import { APP_ROUTES } from 'constants/routes';
import { useAuth } from 'hooks/useAuth';

function ProtectedRoute({ children, allowedRoles = [] }) {
  const location = useLocation();
  const { isAuthenticated, isInitializing, hasAnyRole } = useAuth();

  if (isInitializing) {
    return <AppLoader message="Restoring your secure session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to={APP_ROUTES.LOGIN} replace state={{ from: location }} />;
  }

  if (allowedRoles.length > 0 && !hasAnyRole(allowedRoles)) {
    return <Navigate to={APP_ROUTES.UNAUTHORIZED} replace />;
  }

  return children;
}

export default ProtectedRoute;
