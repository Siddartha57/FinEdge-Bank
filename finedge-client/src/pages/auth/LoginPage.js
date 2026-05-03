import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import BrandLogo from 'components/common/BrandLogo';
import LoginForm from 'components/auth/LoginForm';
import { APP_ROUTES } from 'constants/routes';
import { useAuth } from 'hooks/useAuth';
import { getDefaultRouteForRoles } from 'utils/routeHelpers';

function UserAvatars() {
  const avatarBase = {
    width: '48px',
    height: '48px',
    marginLeft: '-10px',
    border: '3px solid rgba(255,255,255,0.6)',
    fontSize: '0.95rem',
  };

  return (
    <div className="d-flex align-items-center">
      <div className="rounded-circle bg-white d-flex align-items-center justify-content-center fw-bold text-dark" style={{ ...avatarBase, marginLeft: 0 }}>
        A
      </div>
      <div className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white" style={{ ...avatarBase, background: 'linear-gradient(135deg, #7A7FDD 0%, #283394 100%)' }}>
        E
      </div>
      <div className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white" style={{ ...avatarBase, background: 'linear-gradient(135deg, #3D455A 0%, #0F1728 100%)' }}>
        C
      </div>
    </div>
  );
}

function BankingFeaturePill({ icon, label }) {
  return (
    <div
      className="d-inline-flex align-items-center gap-2 rounded-pill px-3 py-2"
      style={{
        backgroundColor: 'rgba(255,255,255,0.12)',
        border: '1px solid rgba(255,255,255,0.14)',
        backdropFilter: 'blur(8px)',
      }}
    >
      <i className={`bi ${icon}`} />
      <span>{label}</span>
    </div>
  );
}

function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, roles, login } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const authMessage = location.state?.authMessage || location.state?.registrationMessage || '';

  if (isAuthenticated) {
    return <Navigate to={getDefaultRouteForRoles(roles)} replace />;
  }

  const handleSubmit = async (credentials) => {
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const session = await login(credentials);
      const nextRoute = location.state?.from?.pathname || getDefaultRouteForRoles(session.roles);

      navigate(nextRoute, { replace: true });
    } catch (error) {
      setErrorMessage(
        error.message || 'Unable to sign in right now. Please check your credentials and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const backgroundOrbStyle = {
    width: '360px',
    height: '360px',
    filter: 'blur(80px)',
    opacity: 0.45,
    pointerEvents: 'none',
  };

  const shellStyle = {
    maxWidth: '1240px',
    borderRadius: '34px',
    boxShadow: '0 36px 80px rgba(35, 47, 95, 0.18)',
    overflow: 'hidden',
  };

  const leftPanelStyle = {
    minHeight: 'min(720px, calc(100vh - 32px))',
    background:
      'radial-gradient(circle at top right, rgba(41, 201, 255, 0.25), transparent 28%), radial-gradient(circle at bottom left, rgba(110, 94, 255, 0.28), transparent 26%), linear-gradient(180deg, #2A2E91 0%, #262B8F 72%, #214EA8 100%)',
    position: 'relative',
    overflow: 'hidden',
  };

  const rightPanelStyle = {
    minHeight: 'min(720px, calc(100vh - 32px))',
    background:
      'radial-gradient(circle at top right, rgba(32, 171, 216, 0.12), transparent 24%), radial-gradient(circle at bottom left, rgba(60, 76, 214, 0.10), transparent 28%), linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 100%)',
    position: 'relative',
    overflow: 'hidden',
  };

  return (
    <div className="min-vh-100 bg-light position-relative overflow-hidden d-flex align-items-center py-2 py-lg-3">
      <div
        className="position-absolute rounded-circle"
        style={{
          ...backgroundOrbStyle,
          background: 'rgba(71, 98, 201, 0.18)',
          top: '3%',
          left: '2%',
        }}
      />
      <div
        className="position-absolute rounded-circle"
        style={{
          ...backgroundOrbStyle,
          background: 'rgba(17, 174, 224, 0.2)',
          right: '2%',
          bottom: '6%',
        }}
      />

      <div className="container px-3 px-lg-4 position-relative">
        <div className="mx-auto bg-white" style={shellStyle}>
          <div className="row g-0">
            <div className="col-12 col-lg-6 text-white p-4 p-md-4 d-flex flex-column" style={leftPanelStyle}>
              <div
                className="position-absolute top-0 start-0 w-100 h-100"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)',
                  backgroundSize: '34px 34px',
                  maskImage: 'linear-gradient(180deg, rgba(0,0,0,0.9), rgba(0,0,0,0.1))',
                  pointerEvents: 'none',
                }}
              />
              <div
                className="position-absolute"
                style={{
                  width: '240px',
                  height: '240px',
                  right: '-60px',
                  top: '14%',
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.10)',
                  pointerEvents: 'none',
                }}
              />
              <div
                className="position-absolute"
                style={{
                  width: '160px',
                  height: '160px',
                  left: '-40px',
                  bottom: '18%',
                  borderRadius: '32px',
                  background: 'linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02))',
                  transform: 'rotate(14deg)',
                  pointerEvents: 'none',
                }}
              />
              <div className="mb-4">
                <Link to={APP_ROUTES.ROOT} className="d-inline-block">
                  <BrandLogo boxed size="sm" />
                </Link>
              </div>

              <div className="pt-lg-3 mt-lg-2">
                <h1 className="fw-bold mb-3" style={{ fontSize: 'clamp(2.15rem, 3.2vw, 3.35rem)', lineHeight: 1.16 }}>
                  Experience the next generation of banking.
                </h1>
                <p className="mb-0" style={{ color: 'rgba(255,255,255,0.82)', fontSize: 'clamp(1rem, 1.2vw, 1.12rem)', lineHeight: 1.6, maxWidth: '470px' }}>
                  Secure, intuitive, and designed for your financial growth. Manage your assets with precision.
                </p>
              </div>

              <div className="d-flex flex-wrap gap-2 pt-3">
                <BankingFeaturePill icon="bi-shield-check" label="Secure Login" />
                <BankingFeaturePill icon="bi-lightning-charge" label="Instant Transfers" />
                <BankingFeaturePill icon="bi-file-earmark-text" label="Smart Statements" />
              </div>

              <div className="mt-auto pt-4 d-flex flex-column flex-sm-row align-items-sm-center gap-3">
                <UserAvatars />
                <p className="mb-0" style={{ color: 'rgba(255,255,255,0.82)', fontSize: '1.15rem' }}>
                  Joined by 50k+ global users
                </p>
              </div>
            </div>

            <div className="col-12 col-lg-6 bg-white p-4 p-md-4 d-flex align-items-center" style={rightPanelStyle}>
              <div
                className="position-absolute"
                style={{
                  top: '34px',
                  right: '42px',
                  width: '180px',
                  height: '180px',
                  borderRadius: '28px',
                  border: '1px solid rgba(31, 79, 139, 0.08)',
                  transform: 'rotate(18deg)',
                  pointerEvents: 'none',
                }}
              />
              <div className="w-100 px-lg-4">
                <div className="d-flex align-items-center justify-content-between gap-3 mb-5 flex-wrap">
                  <div>
                    <h2 className="fw-bold mb-3" style={{ color: '#152240', fontSize: 'clamp(2.5rem, 3.2vw, 3.9rem)' }}>
                      Welcome Back
                    </h2>
                    <p className="mb-0" style={{ color: '#7186A5', fontSize: 'clamp(1.15rem, 1.5vw, 1.35rem)', maxWidth: '470px', lineHeight: 1.45 }}>
                      Enter your credentials to access your secure account
                    </p>
                  </div>

                  <Link to={APP_ROUTES.ROOT} className="btn btn-outline-primary rounded-pill px-4">
                    Back To Home
                  </Link>
                </div>

                {authMessage ? (
                  <div
                    className="alert border-0 py-3 px-4 mb-4"
                    style={{ backgroundColor: '#ECFDF3', color: '#067647', borderRadius: '18px' }}
                  >
                    {authMessage}
                  </div>
                ) : null}

                <LoginForm
                  onSubmit={handleSubmit}
                  isSubmitting={isSubmitting}
                  errorMessage={errorMessage}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
