import AppNavigation from 'components/navigation/AppNavigation';
import { useAuth } from 'hooks/useAuth';
import { getPrimaryRole } from 'utils/routeHelpers';

function DashboardLayout({ children }) {
  const { roles } = useAuth();

  return (
    <div className="dashboard-layout">
      <AppNavigation />
      <main className="dashboard-main">
        <div className="dashboard-banner">
          <p className="eyebrow">Current access</p>
          <h2>{getPrimaryRole(roles) || 'Secure workspace'}</h2>
          <p className="muted-text">
            Each workspace is isolated behind route guards and backed by service-layer API calls.
          </p>
        </div>
        {children}
      </main>
    </div>
  );
}

export default DashboardLayout;
