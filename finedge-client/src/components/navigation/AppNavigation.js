import { useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';

import BrandLogo from 'components/common/BrandLogo';
import { ROLE_NAVIGATION } from 'constants/navigation';
import { APP_ROUTES } from 'constants/routes';
import { useAuth } from 'hooks/useAuth';
import { getPrimaryRole } from 'utils/routeHelpers';

const desktopShellStyle = {
  width: '240px',
  height: '100dvh',
  background: 'linear-gradient(180deg, #232A86 0%, #252A84 100%)',
};

const mobileShellStyle = {
  width: '280px',
  background: 'linear-gradient(180deg, #232A86 0%, #252A84 100%)',
};

function AppNavigation({ variant = 'desktop', isOpen = false, onClose = () => {} }) {
  const { roles, logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const primaryRole = getPrimaryRole(roles);
  const navigationConfig = ROLE_NAVIGATION[primaryRole] || {
    portalLabel: 'Secure Portal',
    items: [],
  };
  const dashboardRoutes = [
    APP_ROUTES.ADMIN_DASHBOARD,
    APP_ROUTES.EMPLOYEE_DASHBOARD,
    APP_ROUTES.CUSTOMER_DASHBOARD,
  ];
  const isMobileVariant = variant === 'mobile';

  useEffect(() => {
    if (isMobileVariant) {
      onClose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  useEffect(() => {
    if (!isMobileVariant) {
      return undefined;
    }

    const originalOverflow = document.body.style.overflow;

    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = originalOverflow;
    }

    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isMobileVariant, isOpen]);

  const handleLogout = async () => {
    onClose();
    await logout();
    navigate(APP_ROUTES.LOGIN, { replace: true });
  };

  const navigationContent = (
    <>
      <div className="px-2">
        <div className="d-flex align-items-start justify-content-between gap-3">
          <div>
            <BrandLogo boxed size="sm" />
            <p className="mb-0 mt-2 text-white text-opacity-75 fs-6">
              {navigationConfig.portalLabel}
            </p>
          </div>
          {isMobileVariant ? (
            <button
              type="button"
              className="btn btn-sm border-0 text-white d-lg-none"
              onClick={onClose}
              aria-label="Close navigation menu"
            >
              <i className="bi bi-x-lg fs-5" />
            </button>
          ) : null}
        </div>
      </div>

      <nav className="d-grid gap-2 mt-5" aria-label="Primary navigation">
        {navigationConfig.items.map((item) => {
          if (item.disabled || !item.path) {
            return (
              <button
                key={item.label}
                type="button"
                className="btn text-start d-flex align-items-center gap-3 rounded-4 py-3 px-3 fs-6 text-white text-opacity-75 border-0 shadow-none"
              >
                <i className={`bi ${item.icon} fs-5 flex-shrink-0`} />
                <span className="lh-sm">{item.label}</span>
              </button>
            );
          }

          return (
            <NavLink
              key={item.label}
              to={item.path}
              end={dashboardRoutes.includes(item.path)}
              className="d-flex align-items-center gap-3 fw-medium rounded-4 py-3 px-3 fs-6 text-decoration-none"
              style={({ isActive }) => ({
                color: 'rgba(255,255,255,0.92)',
                background: isActive
                  ? 'linear-gradient(90deg, #18B0D8 0%, #14A8D0 100%)'
                  : 'transparent',
                boxShadow: isActive ? '0 10px 24px rgba(24, 176, 216, 0.18)' : 'none',
              })}
              onClick={onClose}
            >
              <i className={`bi ${item.icon} fs-5 flex-shrink-0`} />
              <span className="lh-sm">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="mt-auto pt-4">
        <button
          className="btn w-100 d-flex align-items-center gap-3 text-white text-start rounded-4 py-3 px-3 fs-6 border border-light border-opacity-10"
          type="button"
          onClick={handleLogout}
          style={{ backgroundColor: 'transparent' }}
        >
          <i className="bi bi-box-arrow-right fs-5" />
          <span>Logout</span>
        </button>
        <div className="px-2 mt-3 small text-white text-opacity-75">{user?.email || ''}</div>
      </div>
    </>
  );

  if (isMobileVariant) {
    return (
      <>
        <div
          className={`offcanvas offcanvas-start text-white border-0 d-lg-none ${
            isOpen ? 'show' : ''
          }`}
          tabIndex="-1"
          style={{
            ...mobileShellStyle,
            visibility: isOpen ? 'visible' : 'hidden',
          }}
          aria-modal={isOpen ? 'true' : 'false'}
          role="dialog"
        >
          <div className="d-flex flex-column h-100 overflow-auto px-3 py-4">{navigationContent}</div>
        </div>
        {isOpen ? (
          <div
            className="offcanvas-backdrop fade show d-lg-none"
            onClick={onClose}
            role="button"
            tabIndex={0}
            aria-label="Close navigation backdrop"
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onClose();
              }
            }}
          />
        ) : null}
      </>
    );
  }

  return (
    <aside
      className="d-none d-lg-flex flex-column px-3 py-4 text-white overflow-auto flex-shrink-0"
      style={desktopShellStyle}
    >
      {navigationContent}
    </aside>
  );
}

export default AppNavigation;
