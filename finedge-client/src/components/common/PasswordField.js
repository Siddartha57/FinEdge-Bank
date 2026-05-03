import { useState } from 'react';

function PasswordField({
  className = 'form-control',
  wrapperClassName = 'input-group flex-nowrap password-field__group',
  toggleClassName = 'btn password-field__toggle',
  inputStyle,
  toggleStyle,
  ...props
}) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className={wrapperClassName}>
      <input
        {...props}
        type={isVisible ? 'text' : 'password'}
        className={`${className} password-field__input`}
        style={inputStyle}
      />
      <button
        type="button"
        className={`${toggleClassName} password-field__toggle`}
        style={toggleStyle}
        onClick={() => setIsVisible((current) => !current)}
        disabled={props.disabled}
        aria-label={isVisible ? 'Hide password' : 'Show password'}
        aria-pressed={isVisible}
      >
        <i className={`bi ${isVisible ? 'bi-eye-slash' : 'bi-eye'}`} aria-hidden="true" />
      </button>
    </div>
  );
}

export default PasswordField;
