import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

import { APP_ROUTES } from 'constants/routes';
import { useAuth } from 'hooks/useAuth';

const getGreeting = () => {
  const hour = new Date().getHours();

  if (hour < 12) {
    return 'Good Morning';
  }

  if (hour < 17) {
    return 'Good Afternoon';
  }

  return 'Good Evening';
};

const formatDate = () =>
  new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date());

const getInitials = (name = 'User') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

function AppHeader({ onOpenNavigation = () => {} }) {
  const { logout, user, roles } = useAuth();
  const primaryRole = roles[0] || 'User';
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handlePointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  return (
    <header className="sticky-top z-3 flex-shrink-0 d-flex flex-wrap align-items-center justify-content-between gap-3 px-3 px-md-4 px-lg-5 py-3 bg-white border-bottom">
      <div className="d-flex align-items-start align-items-md-center gap-3 flex-grow-1">
        <button
          type="button"
          className="btn btn-outline-primary rounded-3 d-lg-none"
          onClick={onOpenNavigation}
          aria-label="Open navigation menu"
        >
          <i className="bi bi-list fs-4" />
        </button>
        <div>
          <h1 className="mb-1 fw-bold text-dark fs-3" style={{ fontSize: 'clamp(1.55rem, 4vw, 2.6rem)' }}>
            {getGreeting()}, {user?.name || 'User'}
          </h1>
          <p className="mb-0 text-secondary" style={{ fontSize: 'clamp(0.92rem, 2vw, 1.15rem)' }}>
            {formatDate()}
          </p>
        </div>
      </div>

      <div className="d-flex align-items-center gap-3 gap-md-4 ms-auto">
        <div className="position-relative" ref={menuRef}>
          <button
            type="button"
            className="btn border-0 bg-transparent p-0 d-flex align-items-center gap-3"
            onClick={() => setIsMenuOpen((current) => !current)}
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
          >
            <div
              className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white bg-primary bg-gradient fs-5"
              style={{ width: '46px', height: '46px' }}
            >
              {getInitials(user?.name)}
            </div>
            <div className="lh-sm text-start d-none d-sm-block">
              <div className="fw-semibold text-dark fs-5">{user?.name || 'User'}</div>
              <div className="text-secondary">
                {primaryRole}
                {user?.customerRefId ? ` | ${user.customerRefId}` : ''}
              </div>
            </div>
            <i className={`bi ${isMenuOpen ? 'bi-chevron-up' : 'bi-chevron-down'} text-secondary`} />
          </button>

          <div
            className={`dropdown-menu dropdown-menu-end border-0 shadow rounded-4 p-2 mt-3 ${
              isMenuOpen ? 'show' : ''
            }`}
            style={{ minWidth: '220px' }}
          >
            <Link
              to={APP_ROUTES.PROFILE}
              className="dropdown-item rounded-3 d-flex align-items-center gap-2 py-2"
              onClick={() => setIsMenuOpen(false)}
            >
              <i className="bi bi-person-circle" />
              <span>Profile</span>
            </Link>
            <button
              type="button"
              className="dropdown-item rounded-3 d-flex align-items-center gap-2 py-2"
              onClick={async () => {
                setIsMenuOpen(false);
                await logout();
                navigate(APP_ROUTES.LOGIN, { replace: true });
              }}
            >
              <i className="bi bi-box-arrow-right" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

export default AppHeader;
