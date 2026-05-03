import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import BrandLogo from 'components/common/BrandLogo';
import PasswordField from 'components/common/PasswordField';
import { APP_ROUTES } from 'constants/routes';
import { useAuth } from 'hooks/useAuth';
import { authService } from 'services/authService';
import {
  getFirstValidationError,
  validateForgotPasswordEmailForm,
  validateResetPasswordForm,
} from 'utils/formValidation';
import { getDefaultRouteForRoles } from 'utils/routeHelpers';

const backgroundOrbStyle = {
  width: '360px',
  height: '360px',
  filter: 'blur(80px)',
  opacity: 0.45,
  pointerEvents: 'none',
};

const shellStyle = {
  maxWidth: '1200px',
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

const inputShellStyle = {
  backgroundColor: '#F3F6FB',
  borderRadius: '22px',
  minHeight: '68px',
};

const inputStyle = {
  backgroundColor: 'transparent',
  border: 'none',
  boxShadow: 'none',
  color: '#1A2640',
  fontSize: '1rem',
};

const inputIconStyle = {
  backgroundColor: 'transparent',
  border: 'none',
  paddingLeft: '1.25rem',
  paddingRight: '0.5rem',
};

const submitStyle = {
  minHeight: '68px',
  borderRadius: '24px',
  border: 'none',
  background: 'linear-gradient(90deg, #18B3DA 0%, #0F9FC6 100%)',
  boxShadow: '0 16px 30px rgba(24, 179, 218, 0.25)',
  fontSize: '1.05rem',
  fontWeight: 700,
};

const iconStyle = {
  color: '#97A6BF',
  fontSize: '1.3rem',
  lineHeight: 1,
};

const passwordValidationHints = [
  'At least 8 characters',
  'At least one letter',
  'At least one number and one special character',
];

const createCaptchaCode = (length = 6) => {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length }, () => charset[Math.floor(Math.random() * charset.length)]).join('');
};

const maskEmail = (email) => {
  const [localPart = '', domainPart = ''] = email.split('@');

  if (!localPart || !domainPart) {
    return email;
  }

  if (localPart.length <= 2) {
    return `${localPart[0] || ''}***@${domainPart}`;
  }

  return `${localPart.slice(0, 2)}${'*'.repeat(Math.max(localPart.length - 3, 2))}${localPart.slice(-1)}@${domainPart}`;
};

function SecurityFeaturePill({ icon, label }) {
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

function StepStatusCard({ stepNumber, title, note, isActive, isComplete }) {
  return (
    <div
      className="rounded-4 p-3"
      style={{
        border: `1px solid ${isActive ? '#18B3DA' : '#D8E3F1'}`,
        background: isActive
          ? 'linear-gradient(180deg, rgba(24, 179, 218, 0.1), rgba(24, 179, 218, 0.03))'
          : '#FFFFFF',
        boxShadow: isActive ? '0 16px 34px rgba(24, 179, 218, 0.14)' : 'none',
      }}
    >
      <div className="d-flex align-items-start gap-3">
        <div
          className="rounded-circle d-inline-flex align-items-center justify-content-center fw-bold"
          style={{
            width: '38px',
            height: '38px',
            background: isComplete
              ? 'linear-gradient(135deg, #18B3DA 0%, #0F9FC6 100%)'
              : isActive
                ? '#E8FAFE'
                : '#F1F5FB',
            color: isComplete ? '#FFFFFF' : isActive ? '#0F9FC6' : '#60728D',
          }}
        >
          {isComplete ? <i className="bi bi-check-lg" aria-hidden="true" /> : stepNumber}
        </div>
        <div>
          <div className="fw-bold text-dark">{title}</div>
          <div className="small" style={{ color: '#61748E' }}>{note}</div>
        </div>
      </div>
    </div>
  );
}

function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { isAuthenticated, roles } = useAuth();
  const [step, setStep] = useState(1);
  const [emailForm, setEmailForm] = useState({ email: '', captchaAnswer: '' });
  const [resetForm, setResetForm] = useState({ otp: '', newPassword: '', confirmPassword: '' });
  const [captchaCode, setCaptchaCode] = useState(() => createCaptchaCode());
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [isRequestingOtp, setIsRequestingOtp] = useState(false);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [emailErrors, setEmailErrors] = useState({});
  const [resetErrors, setResetErrors] = useState({});
  const [emailTouched, setEmailTouched] = useState({});
  const [resetTouched, setResetTouched] = useState({});

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [step]);

  if (isAuthenticated) {
    return <Navigate to={getDefaultRouteForRoles(roles)} replace />;
  }

  const refreshCaptcha = () => {
    const nextCaptchaCode = createCaptchaCode();
    const nextEmailForm = {
      ...emailForm,
      captchaAnswer: '',
    };

    setCaptchaCode(nextCaptchaCode);
    setEmailForm(nextEmailForm);
    setEmailErrors(validateForgotPasswordEmailForm(nextEmailForm, nextCaptchaCode));
  };

  const handleEmailFieldChange = (event) => {
    const { name, value } = event.target;
    const nextEmailForm = { ...emailForm, [name]: value };

    setEmailForm(nextEmailForm);
    setEmailErrors(validateForgotPasswordEmailForm(nextEmailForm, captchaCode));
    setErrorMessage('');
    setStatusMessage('');
  };

  const handleEmailFieldBlur = (field) => {
    setEmailTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setEmailErrors(validateForgotPasswordEmailForm(emailForm, captchaCode));
  };

  const handleResetFieldChange = (event) => {
    const { name, value } = event.target;
    const nextResetForm = {
      ...resetForm,
      [name]: name === 'otp' ? value.replace(/\D/g, '').slice(0, 6) : value,
    };

    setResetForm(nextResetForm);
    setResetErrors(
      validateResetPasswordForm({
        ...nextResetForm,
        email: submittedEmail,
      })
    );
    setErrorMessage('');
  };

  const handleResetFieldBlur = (field) => {
    setResetTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setResetErrors(
      validateResetPasswordForm({
        ...resetForm,
        email: submittedEmail,
      })
    );
  };

  const handleRequestOtp = async (event) => {
    event.preventDefault();

    const validationErrors = validateForgotPasswordEmailForm(emailForm, captchaCode);

    if (Object.keys(validationErrors).length) {
      setEmailTouched({
        email: true,
        captchaAnswer: true,
      });
      setEmailErrors(validationErrors);
      setErrorMessage(getFirstValidationError(validationErrors));
      return;
    }

    setIsRequestingOtp(true);
    setErrorMessage('');

    try {
      const response = await authService.forgotPassword({ email: emailForm.email.trim() });
      setSubmittedEmail(emailForm.email.trim());
      setStep(2);
      setStatusMessage(response?.message || 'If the email is registered, an OTP will be sent.');
      setResetForm({ otp: '', newPassword: '', confirmPassword: '' });
      setEmailErrors({});
      setResetErrors({});
      setEmailTouched({});
      setResetTouched({});
      refreshCaptcha();
    } catch (error) {
      setErrorMessage(error.message || 'We could not start password recovery right now. Please try again.');
      refreshCaptcha();
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const handleResendOtp = async () => {
    setIsRequestingOtp(true);
    setErrorMessage('');

    try {
      const response = await authService.forgotPassword({ email: submittedEmail });
      setStatusMessage(response?.message || 'A fresh OTP request has been submitted for your email.');
    } catch (error) {
      setErrorMessage(error.message || 'Unable to resend OTP right now. Please try again.');
    } finally {
      setIsRequestingOtp(false);
    }
  };

  const handleResetPassword = async (event) => {
    event.preventDefault();

    const validationErrors = validateResetPasswordForm({
      ...resetForm,
      email: submittedEmail,
    });

    if (Object.keys(validationErrors).length) {
      setResetTouched({
        otp: true,
        newPassword: true,
        confirmPassword: true,
      });
      setResetErrors(validationErrors);
      setErrorMessage(getFirstValidationError(validationErrors));
      return;
    }

    setIsResettingPassword(true);
    setErrorMessage('');

    try {
      const response = await authService.resetPassword({
        email: submittedEmail,
        otp: resetForm.otp.trim(),
        newPassword: resetForm.newPassword,
      });

      navigate(APP_ROUTES.LOGIN, {
        replace: true,
        state: {
          authMessage: response?.message || 'Password reset successful. Sign in with your new password.',
        },
      });
    } catch (error) {
      setErrorMessage(error.message || 'Unable to reset password with the provided OTP. Please try again.');
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleUseDifferentEmail = () => {
    setStep(1);
    setSubmittedEmail('');
    setEmailForm({
      email: '',
      captchaAnswer: '',
    });
    setResetForm({ otp: '', newPassword: '', confirmPassword: '' });
    setStatusMessage('');
    setErrorMessage('');
    setEmailErrors({});
    setResetErrors({});
    setEmailTouched({});
    setResetTouched({});
    setCaptchaCode(createCaptchaCode());
  };

  const visibleEmailErrors = Object.fromEntries(
    Object.entries(emailErrors).map(([field, value]) => [field, emailTouched[field] ? value : ''])
  );
  const visibleResetErrors = Object.fromEntries(
    Object.entries(resetErrors).map(([field, value]) => [field, resetTouched[field] ? value : ''])
  );

  return (
    <div className="min-vh-100 bg-light position-relative overflow-hidden d-flex align-items-center py-2 py-lg-3">
      <div className="position-absolute rounded-circle" style={{ ...backgroundOrbStyle, background: 'rgba(71, 98, 201, 0.18)', top: '3%', left: '2%' }} />
      <div className="position-absolute rounded-circle" style={{ ...backgroundOrbStyle, background: 'rgba(17, 174, 224, 0.2)', right: '2%', bottom: '6%' }} />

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
              <div className="position-absolute" style={{ width: '240px', height: '240px', right: '-60px', top: '14%', borderRadius: '50%', border: '1px solid rgba(255,255,255,0.10)', pointerEvents: 'none' }} />
              <div className="position-absolute" style={{ width: '160px', height: '160px', left: '-40px', bottom: '18%', borderRadius: '32px', background: 'linear-gradient(135deg, rgba(255,255,255,0.08), rgba(255,255,255,0.02))', transform: 'rotate(14deg)', pointerEvents: 'none' }} />

              <div className="mb-4">
                <Link to={APP_ROUTES.ROOT} className="d-inline-block">
                  <BrandLogo boxed size="sm" />
                </Link>
              </div>

              <div className="pt-lg-3 mt-lg-2">
                <div className="d-inline-flex align-items-center gap-2 rounded-pill px-3 py-2 mb-4" style={{ backgroundColor: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.14)', backdropFilter: 'blur(8px)' }}>
                  <i className="bi bi-shield-lock" />
                  <span>Secure password recovery</span>
                </div>
                <h1 className="fw-bold mb-3" style={{ fontSize: 'clamp(2.15rem, 3.2vw, 3.35rem)', lineHeight: 1.16 }}>
                  Recover account access with OTP verification.
                </h1>
                <p className="mb-0" style={{ color: 'rgba(255,255,255,0.82)', fontSize: 'clamp(1rem, 1.2vw, 1.12rem)', lineHeight: 1.6, maxWidth: '500px' }}>
                  We verify your email, issue a one-time password, and let you set a new password that matches banking-grade sign-in expectations.
                </p>
              </div>

              <div className="d-flex flex-wrap gap-2 pt-4">
                <SecurityFeaturePill icon="bi-envelope-check" label="OTP By Email" />
                <SecurityFeaturePill icon="bi-patch-check" label="CAPTCHA Gate" />
                <SecurityFeaturePill icon="bi-key" label="Strong Password Reset" />
              </div>

              <div className="rounded-5 p-4 mt-4" style={{ background: 'linear-gradient(135deg, rgba(255,255,255,0.14), rgba(255,255,255,0.06))', border: '1px solid rgba(255,255,255,0.12)', backdropFilter: 'blur(12px)' }}>
                <h2 className="h4 fw-bold mb-3">How this works</h2>
                <div className="d-grid gap-3">
                  <StepStatusCard stepNumber={1} title="Verify your email" note="Enter your registered email and pass the CAPTCHA check before OTP generation." isActive={step === 1} isComplete={step > 1} />
                  <StepStatusCard stepNumber={2} title="Reset with OTP" note="Use the 6-digit OTP from email and set a new secure password." isActive={step === 2} isComplete={false} />
                </div>
              </div>

              <div className="mt-auto pt-4">
                <p className="mb-0" style={{ color: 'rgba(255,255,255,0.82)', fontSize: '1rem', lineHeight: 1.7 }}>
                  Never share your OTP with anyone, including bank staff. FinEdge will never ask for it over call or email.
                </p>
              </div>
            </div>

            <div className="col-12 col-lg-6 bg-white p-4 p-md-4 d-flex align-items-center" style={rightPanelStyle}>
              <div className="position-absolute" style={{ top: '34px', right: '42px', width: '180px', height: '180px', borderRadius: '28px', border: '1px solid rgba(31, 79, 139, 0.08)', transform: 'rotate(18deg)', pointerEvents: 'none' }} />

              <div className="w-100 px-lg-4">
                <div className="d-flex align-items-center justify-content-between gap-3 mb-4 flex-wrap">
                  <div>
                    <h2 className="fw-bold mb-3" style={{ color: '#152240', fontSize: 'clamp(2.35rem, 3vw, 3.5rem)' }}>
                      {step === 1 ? 'Forgot Password' : 'Reset Password'}
                    </h2>
                    <p className="mb-0" style={{ color: '#7186A5', fontSize: '1.08rem', maxWidth: '470px', lineHeight: 1.55 }}>
                      {step === 1
                        ? 'Confirm your registered email first. After CAPTCHA verification, we will request a 6-digit OTP for the next step.'
                        : `Enter the OTP delivered to ${maskEmail(submittedEmail)} and choose a new password.`}
                    </p>
                  </div>

                  <Link to={APP_ROUTES.LOGIN} className="btn btn-outline-primary rounded-pill px-4">
                    Back To Login
                  </Link>
                </div>

                {statusMessage ? (
                  <div className="alert border-0 py-3 px-4 mb-4" style={{ backgroundColor: '#ECFDF3', color: '#067647', borderRadius: '18px' }}>
                    {statusMessage}
                  </div>
                ) : null}

                {errorMessage ? (
                  <div className="alert border-0 py-3 px-4 mb-4" style={{ backgroundColor: '#FFF0F0', color: '#B42318', borderRadius: '18px' }}>
                    {errorMessage}
                  </div>
                ) : null}

                {step === 1 ? (
                  <form className="w-100" onSubmit={handleRequestOtp}>
                    <div className="mb-4">
                      <label className="form-label fw-semibold fs-5 text-dark mb-3" htmlFor="recoveryEmail">
                        Registered Email Address
                      </label>
                      <div className="input-group border-0" style={inputShellStyle}>
                        <span className="input-group-text" style={inputIconStyle}>
                          <i aria-hidden="true" className="bi bi-envelope" style={iconStyle} />
                        </span>
                        <input id="recoveryEmail" name="email" type="email" className={`form-control px-2 py-3 ${visibleEmailErrors.email ? 'is-invalid' : ''}`} placeholder="name@finedge.com" style={inputStyle} value={emailForm.email} onChange={handleEmailFieldChange} onBlur={() => handleEmailFieldBlur('email')} autoComplete="email" required />
                      </div>
                      {visibleEmailErrors.email ? <div className="invalid-feedback d-block">{visibleEmailErrors.email}</div> : null}
                    </div>

                    <div className="mb-4">
                      <label className="form-label fw-semibold fs-5 text-dark mb-3">
                        CAPTCHA Verification
                      </label>
                      <div className="rounded-4 p-3 mb-3" style={{ border: '1px solid #D9E4F2', background: 'linear-gradient(180deg, #FFFFFF 0%, #F7FAFF 100%)' }}>
                        <div className="d-flex flex-column flex-sm-row align-items-sm-center justify-content-between gap-3">
                          <div className="rounded-4 px-3 py-3 flex-grow-1" style={{ background: 'repeating-linear-gradient(135deg, rgba(37, 99, 235, 0.05), rgba(37, 99, 235, 0.05) 10px, rgba(24, 179, 218, 0.08) 10px, rgba(24, 179, 218, 0.08) 20px)', border: '1px dashed #C8D7EC', minHeight: '76px' }}>
                            <div className="d-flex align-items-center justify-content-center gap-2 h-100" style={{ letterSpacing: '0.32rem', fontSize: 'clamp(1.35rem, 2vw, 1.7rem)', fontWeight: 800, color: '#20397E', userSelect: 'none', fontFamily: 'monospace' }}>
                              {captchaCode.split('').map((character, index) => (
                                <span
                                  key={`${character}-${index}`}
                                  style={{
                                    display: 'inline-block',
                                    transform: `rotate(${index % 2 === 0 ? -8 : 7}deg) translateY(${index % 2 === 0 ? '-1px' : '2px'})`,
                                  }}
                                >
                                  {character}
                                </span>
                              ))}
                            </div>
                          </div>
                          <button type="button" className="btn btn-outline-primary rounded-pill px-4 py-2 fw-semibold" onClick={refreshCaptcha}>
                            <i className="bi bi-arrow-clockwise me-2" />
                            Refresh
                          </button>
                        </div>
                      </div>

                      <div className="input-group border-0" style={inputShellStyle}>
                        <span className="input-group-text" style={inputIconStyle}>
                          <i aria-hidden="true" className="bi bi-shield-check" style={iconStyle} />
                        </span>
                        <input id="captchaAnswer" name="captchaAnswer" type="text" className={`form-control px-2 py-3 text-uppercase ${visibleEmailErrors.captchaAnswer ? 'is-invalid' : ''}`} placeholder="Enter the CAPTCHA exactly as shown" style={inputStyle} value={emailForm.captchaAnswer} onChange={handleEmailFieldChange} onBlur={() => handleEmailFieldBlur('captchaAnswer')} autoComplete="off" maxLength={6} required />
                      </div>
                      {visibleEmailErrors.captchaAnswer ? <div className="invalid-feedback d-block">{visibleEmailErrors.captchaAnswer}</div> : null}
                      <div className="small mt-2" style={{ color: '#61748E' }}>
                        CAPTCHA is verified on the frontend before the OTP request is sent.
                      </div>
                    </div>

                    <button className="btn btn-info w-100 text-white d-flex align-items-center justify-content-center gap-2" style={submitStyle} type="submit" disabled={isRequestingOtp}>
                      <span>{isRequestingOtp ? 'Requesting OTP...' : 'Send OTP To Email'}</span>
                      <i aria-hidden="true" className="bi bi-arrow-right" style={{ color: '#FFFFFF', fontSize: '1.5rem', lineHeight: 1 }} />
                    </button>
                  </form>
                ) : (
                  <form className="w-100" onSubmit={handleResetPassword}>
                    <div className="rounded-4 p-3 mb-4" style={{ background: 'linear-gradient(180deg, #F7FBFF 0%, #EFF6FF 100%)', border: '1px solid #D8E3F1' }}>
                      <div className="small text-uppercase fw-bold mb-2" style={{ color: '#24358E', letterSpacing: '0.08em' }}>
                        Recovery Email
                      </div>
                      <div className="fw-semibold text-dark">{submittedEmail}</div>
                      <div className="small mt-2" style={{ color: '#61748E' }}>
                        We sent the OTP to this address if it is registered with FinEdge.
                      </div>
                    </div>

                    <div className="mb-4">
                      <label className="form-label fw-semibold fs-5 text-dark mb-3" htmlFor="otp">
                        6-Digit OTP
                      </label>
                      <div className="input-group border-0" style={inputShellStyle}>
                        <span className="input-group-text" style={inputIconStyle}>
                          <i aria-hidden="true" className="bi bi-123" style={iconStyle} />
                        </span>
                        <input id="otp" name="otp" type="text" inputMode="numeric" className={`form-control px-2 py-3 ${visibleResetErrors.otp ? 'is-invalid' : ''}`} placeholder="Enter the OTP" style={{ ...inputStyle, letterSpacing: '0.22rem', fontWeight: 700 }} value={resetForm.otp} onChange={handleResetFieldChange} onBlur={() => handleResetFieldBlur('otp')} maxLength={6} autoComplete="one-time-code" required />
                      </div>
                      {visibleResetErrors.otp ? <div className="invalid-feedback d-block">{visibleResetErrors.otp}</div> : null}
                    </div>

                    <div className="mb-4">
                      <label className="form-label fw-semibold fs-5 text-dark mb-3" htmlFor="newPassword">
                        New Password
                      </label>
                      <div className="input-group border-0" style={inputShellStyle}>
                        <span className="input-group-text" style={inputIconStyle}>
                          <i aria-hidden="true" className="bi bi-lock" style={iconStyle} />
                        </span>
                        <PasswordField
                          id="newPassword"
                          name="newPassword"
                          className={`form-control px-2 py-3 ${visibleResetErrors.newPassword ? 'is-invalid' : ''}`}
                          wrapperClassName="d-flex align-items-center flex-grow-1"
                          toggleClassName="btn"
                          placeholder="Create a strong new password"
                          value={resetForm.newPassword}
                          onChange={handleResetFieldChange}
                          onBlur={() => handleResetFieldBlur('newPassword')}
                          inputStyle={inputStyle}
                          toggleStyle={{ ...inputIconStyle, paddingLeft: '0.5rem', paddingRight: '1.25rem', color: '#97A6BF' }}
                          autoComplete="new-password"
                          required
                        />
                      </div>
                      {visibleResetErrors.newPassword ? <div className="invalid-feedback d-block">{visibleResetErrors.newPassword}</div> : null}
                    </div>

                    <div className="mb-3">
                      <label className="form-label fw-semibold fs-5 text-dark mb-3" htmlFor="confirmPassword">
                        Confirm New Password
                      </label>
                      <div className="input-group border-0" style={inputShellStyle}>
                        <span className="input-group-text" style={inputIconStyle}>
                          <i aria-hidden="true" className="bi bi-shield-lock" style={iconStyle} />
                        </span>
                        <PasswordField
                          id="confirmPassword"
                          name="confirmPassword"
                          className={`form-control px-2 py-3 ${visibleResetErrors.confirmPassword ? 'is-invalid' : ''}`}
                          wrapperClassName="d-flex align-items-center flex-grow-1"
                          toggleClassName="btn"
                          placeholder="Re-enter the new password"
                          value={resetForm.confirmPassword}
                          onChange={handleResetFieldChange}
                          onBlur={() => handleResetFieldBlur('confirmPassword')}
                          inputStyle={inputStyle}
                          toggleStyle={{ ...inputIconStyle, paddingLeft: '0.5rem', paddingRight: '1.25rem', color: '#97A6BF' }}
                          autoComplete="new-password"
                          required
                        />
                      </div>
                      {visibleResetErrors.confirmPassword ? <div className="invalid-feedback d-block">{visibleResetErrors.confirmPassword}</div> : null}
                    </div>

                    <div className="rounded-4 p-3 mb-4" style={{ backgroundColor: '#F8FBFF', border: '1px solid #D8E3F1' }}>
                      <div className="fw-semibold text-dark mb-2">Password requirements</div>
                      <div className="d-grid gap-2">
                        {passwordValidationHints.map((hint) => (
                          <div key={hint} className="d-flex align-items-center gap-2" style={{ color: '#556579' }}>
                            <i className="bi bi-check-circle-fill" style={{ color: '#18B3DA' }} />
                            <span>{hint}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="d-flex flex-column flex-sm-row gap-3">
                      <button className="btn btn-outline-primary rounded-pill px-4 py-3 fw-semibold flex-grow-1" type="button" onClick={handleUseDifferentEmail}>
                        Use Different Email
                      </button>
                      <button className="btn btn-outline-secondary rounded-pill px-4 py-3 fw-semibold flex-grow-1" type="button" onClick={handleResendOtp} disabled={isRequestingOtp}>
                        {isRequestingOtp ? 'Resending OTP...' : 'Resend OTP'}
                      </button>
                    </div>

                    <button className="btn btn-info w-100 text-white d-flex align-items-center justify-content-center gap-2 mt-4" style={submitStyle} type="submit" disabled={isResettingPassword}>
                      <span>{isResettingPassword ? 'Updating Password...' : 'Reset Password Securely'}</span>
                      <i aria-hidden="true" className="bi bi-shield-check" style={{ color: '#FFFFFF', fontSize: '1.35rem', lineHeight: 1 }} />
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
