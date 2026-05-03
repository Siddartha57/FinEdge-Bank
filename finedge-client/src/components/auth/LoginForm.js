import { useState } from 'react';
import { Link } from 'react-router-dom';

import { APP_ROUTES } from 'constants/routes';
import { ROLES } from 'constants/roles';
import { getFirstValidationError, validateLoginForm } from 'utils/formValidation';

function LoginForm({ onSubmit, isSubmitting, errorMessage }) {
  const roleOptions = [ROLES.CUSTOMER, ROLES.EMPLOYEE, ROLES.ADMIN];
  const [formValues, setFormValues] = useState({
    role: ROLES.CUSTOMER,
    email: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [touchedFields, setTouchedFields] = useState({});

  const handleChange = (event) => {
    const { name, value } = event.target;
    const nextValues = {
      ...formValues,
      [name]: value,
    };

    setFormValues(nextValues);
    setTouchedFields((current) => ({
      ...current,
      [name]: true,
    }));
    setFieldErrors(validateLoginForm(nextValues));
  };

  const handleBlur = (event) => {
    const { name } = event.target;

    setTouchedFields((current) => ({
      ...current,
      [name]: true,
    }));
    setFieldErrors(validateLoginForm(formValues));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validateLoginForm(formValues);

    if (Object.keys(validationErrors).length) {
      setTouchedFields({
        email: true,
        password: true,
      });
      setFieldErrors(validationErrors);
      return;
    }

    await onSubmit(formValues);
  };

  const emailError = touchedFields.email ? fieldErrors.email : '';
  const passwordError = touchedFields.password ? fieldErrors.password : '';
  const visibleErrorMessage = getFirstValidationError({
    email: emailError,
    password: passwordError,
  });

  const shellStyle = {
    backgroundColor: '#EEF3F9',
    borderRadius: '24px',
    padding: '6px',
  };

  const activeRoleStyle = {
    background: 'linear-gradient(180deg, #2D3194 0%, #262C90 100%)',
    color: '#FFFFFF',
    borderRadius: '20px',
    boxShadow: '0 10px 22px rgba(38, 44, 144, 0.18)',
  };

  const inactiveRoleStyle = {
    backgroundColor: 'transparent',
    color: '#46597A',
    borderRadius: '20px',
  };

  const inputShellStyle = {
    backgroundColor: '#F3F6FB',
    borderRadius: '22px',
    minHeight: '72px',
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
    minHeight: '72px',
    borderRadius: '26px',
    border: 'none',
    background: 'linear-gradient(90deg, #18B3DA 0%, #0F9FC6 100%)',
    boxShadow: '0 16px 30px rgba(24, 179, 218, 0.25)',
    fontSize: '1.1rem',
    fontWeight: 700,
  };

  const footerLinkStyle = {
    color: '#262C90',
    fontWeight: 700,
  };

  const iconStyle = {
    color: '#97A6BF',
    fontSize: '1.4rem',
    lineHeight: 1,
  };

  return (
    <form className="w-100" onSubmit={handleSubmit}>
      <div className="mb-4">
        <label className="form-label fw-semibold fs-5 text-dark mb-3">Login as</label>
        <div className="d-flex w-100" style={shellStyle}>
          {roleOptions.map((role) => {
            const isActive = formValues.role === role;

            return (
              <button
                key={role}
                className="btn flex-fill fw-medium py-3"
                style={isActive ? activeRoleStyle : inactiveRoleStyle}
                type="button"
                onClick={() =>
                  setFormValues((currentValues) => ({
                    ...currentValues,
                    role,
                  }))
                }
              >
                {role}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-4">
        <label className="form-label fw-semibold fs-5 text-dark mb-3" htmlFor="email">
          Email Address
        </label>
        <div className="input-group border-0" style={inputShellStyle}>
          <span className="input-group-text" style={inputIconStyle}>
            <i aria-hidden="true" className="bi bi-envelope" style={iconStyle} />
          </span>
          <input
            id="email"
            name="email"
            type="email"
            className={`form-control px-2 py-3 ${emailError ? 'is-invalid' : ''}`}
            placeholder="name@finedge.com"
            style={inputStyle}
            value={formValues.email}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />
        </div>
        {emailError ? <div className="invalid-feedback d-block">{emailError}</div> : null}
      </div>

      <div className="mb-4">
        <div className="d-flex align-items-center justify-content-between mb-3">
          <label className="form-label fw-semibold fs-5 text-dark mb-0" htmlFor="password">
            Password
          </label>
          <Link
            className="btn btn-link text-decoration-none p-0 fw-semibold"
            style={{ color: '#11AEE0' }}
            to={APP_ROUTES.FORGOT_PASSWORD}
          >
            Forgot password?
          </Link>
        </div>

        <div className="input-group border-0" style={inputShellStyle}>
          <span className="input-group-text" style={inputIconStyle}>
            <i aria-hidden="true" className="bi bi-lock" style={iconStyle} />
          </span>
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            className={`form-control px-2 py-3 ${passwordError ? 'is-invalid' : ''}`}
            placeholder="........"
            style={inputStyle}
            value={formValues.password}
            onChange={handleChange}
            onBlur={handleBlur}
            required
          />
          <button
            className="btn"
            style={{
              ...inputIconStyle,
              paddingLeft: '0.5rem',
              paddingRight: '1.25rem',
            }}
            type="button"
            onClick={() => setShowPassword((currentValue) => !currentValue)}
          >
            <i
              aria-hidden="true"
              className={`bi ${showPassword ? 'bi-eye' : 'bi-eye-slash'}`}
              style={iconStyle}
            />
          </button>
        </div>
        {passwordError ? <div className="invalid-feedback d-block">{passwordError}</div> : null}
      </div>

      {visibleErrorMessage || errorMessage ? (
        <div className="alert border-0 py-3 px-4 mb-4" style={{ backgroundColor: '#FFF0F0', color: '#B42318', borderRadius: '18px' }}>
          {visibleErrorMessage || errorMessage}
        </div>
      ) : null}

      <button className="btn btn-info w-100 text-white d-flex align-items-center justify-content-center gap-2 mb-5" style={submitStyle} type="submit" disabled={isSubmitting}>
        <span>{isSubmitting ? 'Signing In...' : 'Sign In to Your Account'}</span>
        <i aria-hidden="true" className="bi bi-arrow-right" style={{ color: '#FFFFFF', fontSize: '1.5rem', lineHeight: 1 }} />
      </button>

      <p className="text-center mb-0 fs-5" style={{ color: '#5F6F89' }}>
        New to FinEdge?{' '}
        <Link
          className="btn btn-link text-decoration-none p-0 align-baseline"
          style={footerLinkStyle}
          to={APP_ROUTES.REGISTER}
        >
          Open an account
        </Link>
      </p>
    </form>
  );
}

export default LoginForm;
