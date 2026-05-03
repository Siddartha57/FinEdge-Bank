import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import BrandLogo from 'components/common/BrandLogo';
import { APP_ROUTES } from 'constants/routes';
import { useAuth } from 'hooks/useAuth';
import { authService } from 'services/authService';
import {
  getFirstValidationError,
  validateRegisterStepOneForm,
  validateRegisterStepTwoForm,
} from 'utils/formValidation';
import { getDefaultRouteForRoles } from 'utils/routeHelpers';

const INITIAL_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  phoneNumber: '',
  gender: '',
  dateOfBirth: '',
  panNumber: '',
  aadhaarNumber: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  nationality: 'Indian',
};

const stepItems = [
  {
    key: 1,
    label: 'Personal Details',
    note: 'Basic profile and login information',
  },
  {
    key: 2,
    label: 'Identity & Address',
    note: 'KYC and residential details',
  },
];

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
  minHeight: '66px',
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
  minHeight: '66px',
  borderRadius: '24px',
  border: 'none',
  background: 'linear-gradient(90deg, #18B3DA 0%, #0F9FC6 100%)',
  boxShadow: '0 16px 30px rgba(24, 179, 218, 0.25)',
  fontSize: '1.05rem',
  fontWeight: 700,
};

const iconStyle = {
  color: '#97A6BF',
  fontSize: '1.2rem',
  lineHeight: 1,
};

function RegistrationFeaturePill({ icon, label }) {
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

const STEP_ONE_FIELDS = [
  'firstName',
  'lastName',
  'email',
  'password',
  'confirmPassword',
  'phoneNumber',
  'gender',
  'dateOfBirth',
];

const STEP_TWO_FIELDS = [
  'panNumber',
  'aadhaarNumber',
  'address',
  'city',
  'state',
  'pincode',
  'nationality',
];

const getMaximumEligibleBirthDate = () => {
  const today = new Date();
  const maxDate = new Date(
    today.getFullYear() - 18,
    today.getMonth(),
    today.getDate()
  );

  return maxDate.toISOString().split('T')[0];
};

function RegistrationPage() {
  const navigate = useNavigate();
  const { isAuthenticated, roles } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [form, setForm] = useState(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [stepOneErrors, setStepOneErrors] = useState({});
  const [stepTwoErrors, setStepTwoErrors] = useState({});
  const [stepOneTouched, setStepOneTouched] = useState({});
  const [stepTwoTouched, setStepTwoTouched] = useState({});
  const maximumEligibleBirthDate = getMaximumEligibleBirthDate();

  useEffect(() => {
    if (currentStep !== 2) {
      return;
    }

    setStepTwoErrors({});
    setStepTwoTouched({});
    setErrorMessage('');
  }, [currentStep]);

  if (isAuthenticated) {
    return <Navigate to={getDefaultRouteForRoles(roles)} replace />;
  }

  const currentStepTitle = stepItems.find((item) => item.key === currentStep);
  const visibleStepOneErrors = Object.fromEntries(
    Object.entries(stepOneErrors).map(([field, value]) => [field, stepOneTouched[field] ? value : ''])
  );
  const visibleStepTwoErrors = Object.fromEntries(
    Object.entries(stepTwoErrors).map(([field, value]) => [field, stepTwoTouched[field] ? value : ''])
  );

  const handleChange = (field, value) => {
    const nextForm = {
      ...form,
      [field]: value,
    };

    setForm(nextForm);
    setErrorMessage('');

    if (STEP_ONE_FIELDS.includes(field)) {
      if (field === 'dateOfBirth') {
        setStepOneTouched((current) => ({
          ...current,
          dateOfBirth: true,
        }));
      }
      setStepOneErrors(validateRegisterStepOneForm(nextForm));
    }

    if (STEP_TWO_FIELDS.includes(field)) {
      setStepTwoErrors(validateRegisterStepTwoForm(nextForm));
    }
  };

  const handleBlur = (field) => {
    if (STEP_ONE_FIELDS.includes(field)) {
      setStepOneTouched((current) => ({
        ...current,
        [field]: true,
      }));
      setStepOneErrors(validateRegisterStepOneForm(form));
    }

    if (STEP_TWO_FIELDS.includes(field)) {
      setStepTwoTouched((current) => ({
        ...current,
        [field]: true,
      }));
      setStepTwoErrors(validateRegisterStepTwoForm(form));
    }
  };

  const handleNextStep = () => {
    const validationErrors = validateRegisterStepOneForm(form);

    if (Object.keys(validationErrors).length) {
      setStepOneTouched(
        STEP_ONE_FIELDS.reduce((accumulator, field) => ({ ...accumulator, [field]: true }), {})
      );
      setStepOneErrors(validationErrors);
      setErrorMessage(getFirstValidationError(validationErrors));
      return;
    }

    setStepTwoErrors({});
    setStepTwoTouched({});
    setCurrentStep(2);
    setErrorMessage('');
  };

  const handlePreviousStep = () => {
    setCurrentStep(1);
    setErrorMessage('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (currentStep === 1) {
      handleNextStep();
      return;
    }

    const validationErrors = validateRegisterStepTwoForm(form);

    if (Object.keys(validationErrors).length) {
      setStepTwoTouched(
        STEP_TWO_FIELDS.reduce((accumulator, field) => ({ ...accumulator, [field]: true }), {})
      );
      setStepTwoErrors(validationErrors);
      setErrorMessage(getFirstValidationError(validationErrors));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      await authService.register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
        phoneNumber: form.phoneNumber.trim(),
        gender: form.gender,
        dateOfBirth: form.dateOfBirth,
        panNumber: form.panNumber.trim().toUpperCase(),
        aadhaarNumber: form.aadhaarNumber.trim(),
        address: form.address.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        nationality: form.nationality.trim(),
      });

      navigate(APP_ROUTES.LOGIN, {
        replace: true,
        state: {
          registrationMessage:
            'Registration completed successfully. You can now sign in with your new account.',
        },
      });
    } catch (error) {
      setErrorMessage(
        error.message || 'Unable to complete registration right now. Please try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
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
            <div className="col-12 col-lg-5 text-white p-4 p-md-4 d-flex flex-column" style={leftPanelStyle}>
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
                  width: '220px',
                  height: '220px',
                  right: '-48px',
                  top: '16%',
                  borderRadius: '50%',
                  border: '1px solid rgba(255,255,255,0.10)',
                  pointerEvents: 'none',
                }}
              />
              <div
                className="position-absolute"
                style={{
                  width: '150px',
                  height: '150px',
                  left: '-36px',
                  bottom: '20%',
                  borderRadius: '30px',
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

              <div className="pt-lg-2 mt-lg-2">
                <div className="d-inline-flex align-items-center gap-2 rounded-pill px-3 py-2 mb-4 bg-white bg-opacity-10">
                  <i className="bi bi-person-plus" />
                  <span className="small">New Customer Registration</span>
                </div>
                <h1
                  className="fw-bold mb-4"
                  style={{ fontSize: 'clamp(1.85rem, 2.8vw, 3rem)', lineHeight: 1.16 }}
                >
                  Start your FinEdge banking journey in minutes.
                </h1>
                <p
                  className="mb-4"
                  style={{
                    color: 'rgba(255,255,255,0.82)',
                    fontSize: 'clamp(0.94rem, 1.05vw, 1.02rem)',
                    lineHeight: 1.55,
                    maxWidth: '430px',
                  }}
                >
                  Complete your personal details first, then add KYC and address information to open your digital banking relationship securely.
                </p>
              </div>

              <div className="d-flex flex-wrap gap-2 pt-2 pb-2">
                <RegistrationFeaturePill icon="bi-patch-check" label="KYC Ready" />
                <RegistrationFeaturePill icon="bi-shield-lock" label="Secure Onboarding" />
                <RegistrationFeaturePill icon="bi-person-badge" label="Verified Profile" />
              </div>

              <div className="mt-auto">
                <div className="d-grid gap-3">
                  {stepItems.map((item) => {
                    const isActive = item.key === currentStep;
                    const isCompleted = item.key < currentStep;

                    return (
                      <div
                        key={item.key}
                        className="rounded-4 p-3 d-flex align-items-start gap-3"
                        style={{
                          backgroundColor: isActive
                            ? 'rgba(255,255,255,0.18)'
                            : 'rgba(255,255,255,0.08)',
                          border: `1px solid ${
                            isActive ? 'rgba(255,255,255,0.26)' : 'rgba(255,255,255,0.12)'
                          }`,
                        }}
                      >
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center fw-bold"
                          style={{
                            width: '40px',
                            height: '40px',
                            backgroundColor: isCompleted ? '#18B3DA' : 'rgba(255,255,255,0.16)',
                          }}
                        >
                          {isCompleted ? <i className="bi bi-check-lg" /> : item.key}
                        </div>
                          <div>
                            <div className="fw-semibold">{item.label}</div>
                            <div className="small" style={{ color: 'rgba(255,255,255,0.75)' }}>
                              {item.note}
                            </div>
                          </div>
                        </div>
                      );
                  })}
                </div>
              </div>
            </div>

            <div className="col-12 col-lg-7 bg-white p-4 p-md-4 d-flex align-items-center" style={rightPanelStyle}>
              <div
                className="position-absolute"
                style={{
                  top: '30px',
                  right: '42px',
                  width: '170px',
                  height: '170px',
                  borderRadius: '28px',
                  border: '1px solid rgba(31, 79, 139, 0.08)',
                  transform: 'rotate(18deg)',
                  pointerEvents: 'none',
                }}
              />
              <div className="w-100 px-lg-2">
                <div className="d-flex align-items-center justify-content-between gap-3 mb-4 flex-wrap">
                  <div>
                    <h2
                      className="fw-bold mb-2"
                      style={{ color: '#152240', fontSize: 'clamp(1.9rem, 2.6vw, 2.8rem)' }}
                    >
                      {currentStepTitle?.label}
                    </h2>
                    <p
                      className="mb-0"
                      style={{
                        color: '#7186A5',
                        fontSize: 'clamp(0.98rem, 1.15vw, 1.08rem)',
                        lineHeight: 1.45,
                        maxWidth: '520px',
                      }}
                    >
                      {currentStep === 1
                        ? 'Add your basic profile details and create your secure login credentials.'
                        : 'Complete identity and address details to finish your customer registration.'}
                    </p>
                  </div>

                  <Link to={APP_ROUTES.ROOT} className="btn btn-outline-primary rounded-pill px-4">
                    Back To Home
                  </Link>
                </div>

                {errorMessage ? (
                  <div
                    className="alert border-0 py-3 px-4 mb-4"
                    style={{ backgroundColor: '#FFF0F0', color: '#B42318', borderRadius: '18px' }}
                  >
                    {errorMessage}
                  </div>
                ) : null}

                <form onSubmit={handleSubmit} noValidate>
                  {currentStep === 1 ? (
                    <div className="row g-3" key="register-step-one">
                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">First Name</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-person" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="firstName"
                            autoComplete="given-name"
                            className={`form-control px-2 py-3 ${
                              visibleStepOneErrors.firstName ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.firstName}
                            onChange={(event) => handleChange('firstName', event.target.value)}
                            onBlur={() => handleBlur('firstName')}
                            placeholder="First name"
                          />
                        </div>
                        {visibleStepOneErrors.firstName ? (
                          <div className="invalid-feedback d-block">{visibleStepOneErrors.firstName}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">Last Name</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-person" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="lastName"
                            autoComplete="family-name"
                            className={`form-control px-2 py-3 ${
                              visibleStepOneErrors.lastName ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.lastName}
                            onChange={(event) => handleChange('lastName', event.target.value)}
                            onBlur={() => handleBlur('lastName')}
                            placeholder="Last name"
                          />
                        </div>
                        {visibleStepOneErrors.lastName ? (
                          <div className="invalid-feedback d-block">{visibleStepOneErrors.lastName}</div>
                        ) : null}
                      </div>

                      <div className="col-12">
                        <label className="form-label fw-semibold text-dark mb-2">Email Address</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-envelope" style={iconStyle} />
                          </span>
                          <input
                            type="email"
                            name="email"
                            autoComplete="email"
                            className={`form-control px-2 py-3 ${
                              visibleStepOneErrors.email ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.email}
                            onChange={(event) => handleChange('email', event.target.value)}
                            onBlur={() => handleBlur('email')}
                            placeholder="name@finedge.com"
                          />
                        </div>
                        {visibleStepOneErrors.email ? (
                          <div className="invalid-feedback d-block">{visibleStepOneErrors.email}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">Password</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-lock" style={iconStyle} />
                          </span>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            name="password"
                            autoComplete="new-password"
                            className={`form-control px-2 py-3 ${
                              visibleStepOneErrors.password ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.password}
                            onChange={(event) => handleChange('password', event.target.value)}
                            onBlur={() => handleBlur('password')}
                            placeholder="Create password"
                          />
                          <button
                            type="button"
                            className="btn"
                            style={{ ...inputIconStyle, paddingLeft: '0.5rem', paddingRight: '1.25rem' }}
                            onClick={() => setShowPassword((current) => !current)}
                          >
                            <i
                              aria-hidden="true"
                              className={`bi ${showPassword ? 'bi-eye' : 'bi-eye-slash'}`}
                              style={iconStyle}
                            />
                          </button>
                        </div>
                        {visibleStepOneErrors.password ? (
                          <div className="invalid-feedback d-block">{visibleStepOneErrors.password}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">Confirm Password</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-shield-lock" style={iconStyle} />
                          </span>
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            name="confirmPassword"
                            autoComplete="new-password"
                            className={`form-control px-2 py-3 ${
                              visibleStepOneErrors.confirmPassword ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.confirmPassword}
                            onChange={(event) => handleChange('confirmPassword', event.target.value)}
                            onBlur={() => handleBlur('confirmPassword')}
                            placeholder="Repeat password"
                          />
                          <button
                            type="button"
                            className="btn"
                            style={{ ...inputIconStyle, paddingLeft: '0.5rem', paddingRight: '1.25rem' }}
                            onClick={() => setShowConfirmPassword((current) => !current)}
                          >
                            <i
                              aria-hidden="true"
                              className={`bi ${showConfirmPassword ? 'bi-eye' : 'bi-eye-slash'}`}
                              style={iconStyle}
                            />
                          </button>
                        </div>
                        {visibleStepOneErrors.confirmPassword ? (
                          <div className="invalid-feedback d-block">{visibleStepOneErrors.confirmPassword}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">Phone Number</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-telephone" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="phoneNumber"
                            autoComplete="tel"
                            inputMode="numeric"
                            maxLength={10}
                            className={`form-control px-2 py-3 ${
                              visibleStepOneErrors.phoneNumber ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.phoneNumber}
                            onChange={(event) =>
                              handleChange('phoneNumber', event.target.value.replace(/\D/g, '').slice(0, 10))
                            }
                            onBlur={() => handleBlur('phoneNumber')}
                            placeholder="10-digit mobile number"
                          />
                        </div>
                        {visibleStepOneErrors.phoneNumber ? (
                          <div className="invalid-feedback d-block">{visibleStepOneErrors.phoneNumber}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">Gender</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-person-badge" style={iconStyle} />
                          </span>
                          <select
                            name="gender"
                            autoComplete="sex"
                            className={`form-select px-2 py-3 ${
                              visibleStepOneErrors.gender ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.gender}
                            onChange={(event) => handleChange('gender', event.target.value)}
                            onBlur={() => handleBlur('gender')}
                          >
                            <option value="">Select gender</option>
                            <option value="Male">Male</option>
                            <option value="Female">Female</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>
                        {visibleStepOneErrors.gender ? (
                          <div className="invalid-feedback d-block">{visibleStepOneErrors.gender}</div>
                        ) : null}
                      </div>

                      <div className="col-12">
                        <label className="form-label fw-semibold text-dark mb-2">Date of Birth</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-calendar-event" style={iconStyle} />
                          </span>
                          <input
                            type="date"
                            name="dateOfBirth"
                            autoComplete="bday"
                            max={maximumEligibleBirthDate}
                            className={`form-control px-2 py-3 ${
                              visibleStepOneErrors.dateOfBirth ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.dateOfBirth}
                            onChange={(event) => handleChange('dateOfBirth', event.target.value)}
                            onBlur={() => handleBlur('dateOfBirth')}
                          />
                        </div>
                        {visibleStepOneErrors.dateOfBirth ? (
                          <div className="invalid-feedback d-block">{visibleStepOneErrors.dateOfBirth}</div>
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div className="row g-3" key="register-step-two">
                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">PAN Number</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-credit-card-2-front" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="panNumber"
                            autoComplete="off"
                            className={`form-control px-2 py-3 ${
                              visibleStepTwoErrors.panNumber ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.panNumber}
                            onChange={(event) => handleChange('panNumber', event.target.value.toUpperCase())}
                            onBlur={() => handleBlur('panNumber')}
                            placeholder="PAN number"
                          />
                        </div>
                        {visibleStepTwoErrors.panNumber ? (
                          <div className="invalid-feedback d-block">{visibleStepTwoErrors.panNumber}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">Aadhaar Number</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-person-vcard" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="aadhaarNumber"
                            autoComplete="off"
                            inputMode="numeric"
                            className={`form-control px-2 py-3 ${
                              visibleStepTwoErrors.aadhaarNumber ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.aadhaarNumber}
                            onChange={(event) =>
                              handleChange('aadhaarNumber', event.target.value.replace(/\D/g, '').slice(0, 12))
                            }
                            onBlur={() => handleBlur('aadhaarNumber')}
                            placeholder="12-digit Aadhaar"
                          />
                        </div>
                        {visibleStepTwoErrors.aadhaarNumber ? (
                          <div className="invalid-feedback d-block">{visibleStepTwoErrors.aadhaarNumber}</div>
                        ) : null}
                      </div>

                      <div className="col-12">
                        <label className="form-label fw-semibold text-dark mb-2">Address</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-geo-alt" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="address"
                            autoComplete="street-address"
                            className={`form-control px-2 py-3 ${
                              visibleStepTwoErrors.address ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.address}
                            onChange={(event) => handleChange('address', event.target.value)}
                            onBlur={() => handleBlur('address')}
                            placeholder="Street or locality"
                          />
                        </div>
                        {visibleStepTwoErrors.address ? (
                          <div className="invalid-feedback d-block">{visibleStepTwoErrors.address}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">City</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-buildings" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="city"
                            autoComplete="address-level2"
                            className={`form-control px-2 py-3 ${
                              visibleStepTwoErrors.city ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.city}
                            onChange={(event) => handleChange('city', event.target.value)}
                            onBlur={() => handleBlur('city')}
                            placeholder="City"
                          />
                        </div>
                        {visibleStepTwoErrors.city ? (
                          <div className="invalid-feedback d-block">{visibleStepTwoErrors.city}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">State</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-globe-central-south-asia" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="state"
                            autoComplete="address-level1"
                            className={`form-control px-2 py-3 ${
                              visibleStepTwoErrors.state ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.state}
                            onChange={(event) => handleChange('state', event.target.value)}
                            onBlur={() => handleBlur('state')}
                            placeholder="State"
                          />
                        </div>
                        {visibleStepTwoErrors.state ? (
                          <div className="invalid-feedback d-block">{visibleStepTwoErrors.state}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">Pincode</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-pin-map" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="pincode"
                            autoComplete="postal-code"
                            inputMode="numeric"
                            className={`form-control px-2 py-3 ${
                              visibleStepTwoErrors.pincode ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.pincode}
                            onChange={(event) =>
                              handleChange('pincode', event.target.value.replace(/\D/g, '').slice(0, 6))
                            }
                            onBlur={() => handleBlur('pincode')}
                            placeholder="6-digit pincode"
                          />
                        </div>
                        {visibleStepTwoErrors.pincode ? (
                          <div className="invalid-feedback d-block">{visibleStepTwoErrors.pincode}</div>
                        ) : null}
                      </div>

                      <div className="col-12 col-md-6">
                        <label className="form-label fw-semibold text-dark mb-2">Nationality</label>
                        <div className="input-group border-0" style={inputShellStyle}>
                          <span className="input-group-text" style={inputIconStyle}>
                            <i aria-hidden="true" className="bi bi-flag" style={iconStyle} />
                          </span>
                          <input
                            type="text"
                            name="nationality"
                            autoComplete="country-name"
                            className={`form-control px-2 py-3 ${
                              visibleStepTwoErrors.nationality ? 'is-invalid' : ''
                            }`}
                            style={inputStyle}
                            value={form.nationality}
                            onChange={(event) => handleChange('nationality', event.target.value)}
                            onBlur={() => handleBlur('nationality')}
                            placeholder="Nationality"
                          />
                        </div>
                        {visibleStepTwoErrors.nationality ? (
                          <div className="invalid-feedback d-block">{visibleStepTwoErrors.nationality}</div>
                        ) : null}
                      </div>
                    </div>
                  )}

                  <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pt-3 mt-2">
                    <p className="mb-0 fs-5" style={{ color: '#5F6F89' }}>
                      Already have an account?{' '}
                      <Link
                        className="text-decoration-none fw-bold"
                        style={{ color: '#262C90' }}
                        to={APP_ROUTES.LOGIN}
                      >
                        Sign in
                      </Link>
                    </p>

                    <div className="d-flex gap-2 ms-md-auto">
                      {currentStep === 2 ? (
                        <button
                          type="button"
                          className="btn btn-light border rounded-4 px-4 py-3 fw-semibold"
                          onClick={handlePreviousStep}
                          disabled={isSubmitting}
                        >
                          Back
                        </button>
                      ) : null}

                      {currentStep === 1 ? (
                        <button
                          type="button"
                          className="btn btn-info text-white px-4 d-flex align-items-center gap-2"
                          style={submitStyle}
                          onClick={handleNextStep}
                        >
                          <span>Continue</span>
                          <i className="bi bi-arrow-right" />
                        </button>
                      ) : (
                        <button
                          type="submit"
                          className="btn btn-info text-white px-4 d-flex align-items-center gap-2"
                          style={submitStyle}
                          disabled={isSubmitting}
                        >
                          <span>{isSubmitting ? 'Creating Account...' : 'Create Customer Account'}</span>
                          <i className="bi bi-check2-circle" />
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default RegistrationPage;
