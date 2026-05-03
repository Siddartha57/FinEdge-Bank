const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\d{10,15}$/;
const REGISTER_PHONE_REGEX = /^\d{10}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const AADHAAR_REGEX = /^[0-9]{12}$/;
const OTP_REGEX = /^\d{6}$/;
const RESET_PASSWORD_REGEX =
  /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,}$/;
const hasValue = (value) => String(value || '').trim().length > 0;
const normalizeText = (value) => String(value || '').trim();

const isAdultDateOfBirth = (value) => {
  if (!hasValue(value)) {
    return false;
  }

  const dateOfBirth = new Date(value);

  if (Number.isNaN(dateOfBirth.getTime())) {
    return false;
  }

  const today = new Date();
  const adultDate = new Date(
    dateOfBirth.getFullYear() + 18,
    dateOfBirth.getMonth(),
    dateOfBirth.getDate()
  );

  return adultDate <= today;
};

export const getFirstValidationError = (errors = {}) =>
  Object.values(errors).find(Boolean) || '';

export const validateLoginForm = (form = {}) => {
  const errors = {};

  if (!hasValue(form.email)) {
    errors.email = 'Email is required';
  } else if (!EMAIL_REGEX.test(normalizeText(form.email))) {
    errors.email = 'Invalid email address';
  }

  if (!hasValue(form.password)) {
    errors.password = 'Password is required';
  }

  return errors;
};

export const validateRegisterStepOneForm = (form = {}) => {
  const errors = {};

  if (!hasValue(form.firstName)) {
    errors.firstName = 'First name is required.';
  } else if (normalizeText(form.firstName).length < 2 || normalizeText(form.firstName).length > 50) {
    errors.firstName = 'First name must be between 2 and 50 characters.';
  }

  if (!hasValue(form.lastName)) {
    errors.lastName = 'Last name is required.';
  } else if (normalizeText(form.lastName).length < 2 || normalizeText(form.lastName).length > 50) {
    errors.lastName = 'Last name must be between 2 and 50 characters.';
  }

  if (!hasValue(form.email)) {
    errors.email = 'Email is required';
  } else if (!EMAIL_REGEX.test(normalizeText(form.email))) {
    errors.email = 'Invalid email address';
  }

  if (!hasValue(form.password)) {
    errors.password = 'Password is required.';
  } else if (String(form.password).length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  if (!hasValue(form.confirmPassword)) {
    errors.confirmPassword = 'Confirm password is required.';
  } else if (form.password !== form.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  if (!hasValue(form.phoneNumber)) {
    errors.phoneNumber = 'Phone number is required';
  } else if (!REGISTER_PHONE_REGEX.test(normalizeText(form.phoneNumber))) {
    errors.phoneNumber = 'Phone number must be exactly 10 digits';
  }

  if (!hasValue(form.gender)) {
    errors.gender = 'Gender is required';
  }

  if (!hasValue(form.dateOfBirth)) {
    errors.dateOfBirth = 'Date of birth is required';
  } else if (!isAdultDateOfBirth(form.dateOfBirth)) {
    errors.dateOfBirth = 'You must be at least 18 years old to register';
  }

  return errors;
};

export const validateRegisterStepTwoForm = (form = {}) => {
  const errors = {};

  if (!hasValue(form.panNumber)) {
    errors.panNumber = 'PAN number is required';
  } else if (!PAN_REGEX.test(normalizeText(form.panNumber).toUpperCase())) {
    errors.panNumber = 'PAN number must be in format: ABCDE1234F';
  }

  if (!hasValue(form.aadhaarNumber)) {
    errors.aadhaarNumber = 'Aadhaar number is required';
  } else if (!AADHAAR_REGEX.test(normalizeText(form.aadhaarNumber))) {
    errors.aadhaarNumber = 'Aadhaar number must be exactly 12 digits';
  }

  if (!hasValue(form.address)) {
    errors.address = 'Address is required.';
  }

  if (!hasValue(form.city)) {
    errors.city = 'City is required.';
  }

  if (!hasValue(form.state)) {
    errors.state = 'State is required.';
  }

  if (!hasValue(form.pincode)) {
    errors.pincode = 'Pincode is required.';
  } else if (!/^\d{6}$/.test(normalizeText(form.pincode))) {
    errors.pincode = 'Pincode must be 6 digits.';
  }

  if (!hasValue(form.nationality)) {
    errors.nationality = 'Nationality is required.';
  }

  return errors;
};

export const validateForgotPasswordEmailForm = (form = {}, captchaCode = '') => {
  const errors = {};

  if (!hasValue(form.email)) {
    errors.email = 'Email is required.';
  } else if (!EMAIL_REGEX.test(normalizeText(form.email))) {
    errors.email = 'Invalid email format.';
  }

  if (!hasValue(form.captchaAnswer)) {
    errors.captchaAnswer = 'Complete the CAPTCHA verification.';
  } else if (normalizeText(form.captchaAnswer).toUpperCase() !== String(captchaCode || '').toUpperCase()) {
    errors.captchaAnswer = 'CAPTCHA verification failed. Please enter the characters exactly as shown.';
  }

  return errors;
};

export const validateResetPasswordForm = (form = {}) => {
  const errors = {};

  if (!hasValue(form.email)) {
    errors.email = 'Email is required.';
  } else if (!EMAIL_REGEX.test(normalizeText(form.email))) {
    errors.email = 'Invalid email format.';
  }

  if (!hasValue(form.otp)) {
    errors.otp = 'OTP is required.';
  } else if (!OTP_REGEX.test(normalizeText(form.otp))) {
    errors.otp = 'OTP must be exactly 6 digits.';
  }

  if (!hasValue(form.newPassword)) {
    errors.newPassword = 'New password is required.';
  } else if (!RESET_PASSWORD_REGEX.test(String(form.newPassword))) {
    errors.newPassword =
      'Password must be at least 8 characters long, contain at least one letter, one number and one special character.';
  }

  if (!hasValue(form.confirmPassword)) {
    errors.confirmPassword = 'Confirm new password is required';
  } else if (form.newPassword !== form.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match';
  }

  return errors;
};

export const validateChangePasswordForm = (form = {}) => {
  const errors = {};

  if (!hasValue(form.currentPassword)) {
    errors.currentPassword = 'Current password is required';
  }

  if (!hasValue(form.newPassword)) {
    errors.newPassword = 'New password is required.';
  } else if (String(form.newPassword).length < 8) {
    errors.newPassword = 'New password must be at least 8 characters.';
  }

  if (!hasValue(form.confirmNewPassword)) {
    errors.confirmNewPassword = 'Confirm new password is required';
  } else if (form.newPassword !== form.confirmNewPassword) {
    errors.confirmNewPassword = 'Passwords do not match';
  }

  if (
    hasValue(form.currentPassword) &&
    hasValue(form.newPassword) &&
    form.currentPassword === form.newPassword
  ) {
    errors.newPassword = 'New password must be different from current password.';
  }

  return errors;
};

export const validateProfileUpdateForm = (form = {}, isCustomerProfile = false) => {
  const errors = {};

  if (!hasValue(form.phoneNumber)) {
    errors.phoneNumber = 'Phone number is required';
  } else if (!PHONE_REGEX.test(normalizeText(form.phoneNumber))) {
    errors.phoneNumber = 'Phone number must be between 10 and 15 digits';
  }

  if (!hasValue(form.gender)) {
    errors.gender = 'Gender is required';
  }

  if (isCustomerProfile) {
    if (!hasValue(form.address)) {
      errors.address = 'Address is required.';
    }

    if (!hasValue(form.city)) {
      errors.city = 'City is required.';
    }

    if (!hasValue(form.state)) {
      errors.state = 'State is required.';
    }

    if (!hasValue(form.pincode)) {
      errors.pincode = 'Pincode is required.';
    } else if (!/^\d{6}$/.test(normalizeText(form.pincode))) {
      errors.pincode = 'Pincode must be 6 digits.';
    }

    if (!hasValue(form.nationality)) {
      errors.nationality = 'Nationality is required.';
    }
  }

  return errors;
};

export const validateAccountClosureForm = (form = {}) => {
  const errors = {};

  if (!hasValue(form.accountId)) {
    errors.accountId = 'Select the account you want to close.';
  }

  if (!hasValue(form.reason)) {
    errors.reason = 'Enter the reason for closing this account.';
  }

  if (!hasValue(form.currentPassword)) {
    errors.currentPassword = 'Password is required to request an account closure';
  }

  return errors;
};

export const validateOpenAccountForm = (form = {}, options = {}) => {
  const errors = {};
  const { requiresFundingAccount = false } = options;

  if (!hasValue(form.accountType)) {
    errors.accountType = 'Account type is required';
  }

  if (!hasValue(form.branchId)) {
    errors.branchId = 'Branch is required';
  }

  if (!hasValue(form.initialDeposit)) {
    errors.initialDeposit = 'Initial deposit is required';
  } else if (Number(form.initialDeposit) < 500) {
    errors.initialDeposit = 'Initial deposit must be at least Rs500';
  }

  if (requiresFundingAccount && !hasValue(form.fundingAccountId)) {
    errors.fundingAccountId = 'Select the account to transfer the opening amount from.';
  }

  if (!hasValue(form.nomineeDetails)) {
    errors.nomineeDetails = 'Enter nominee details.';
  }

  return errors;
};

export const validateBeneficiaryForm = (form = {}) => {
  const errors = {};

  if (!hasValue(form.beneficiaryName)) {
    errors.beneficiaryName = 'Beneficiary name is required';
  } else if (normalizeText(form.beneficiaryName).length < 2 || normalizeText(form.beneficiaryName).length > 100) {
    errors.beneficiaryName = 'Beneficiary name must be between 2 and 100 characters';
  }

  if (!hasValue(form.accountNumber)) {
    errors.accountNumber = 'Account number is required';
  } else {
    const accountNumberLength = normalizeText(form.accountNumber).length;
    if (accountNumberLength < 8 || accountNumberLength > 20) {
      errors.accountNumber = 'Account number must be between 8 and 20 characters';
    }
  }

  if (!hasValue(form.bankId)) {
    errors.bankId = 'Bank name is required';
  }

  if (!hasValue(form.branchId)) {
    errors.branchId = 'Branch name is required';
  }

  if (!hasValue(form.password)) {
    errors.password = 'Password is required to add an external beneficiary';
  }

  return errors;
};

export const validateLoanApplicationForm = (form = {}, loanType = null) => {
  const errors = {};
  const loanAmount = Number(form.loanAmount);
  const tenureMonths = Number(form.tenureMonths);

  if (!hasValue(form.loanTypeId)) {
    errors.loanTypeId = 'Loan type is required';
  }

  if (!hasValue(form.accountId)) {
    errors.accountId = 'Account is required';
  }

  if (!hasValue(form.loanAmount)) {
    errors.loanAmount = 'Loan amount is required';
  } else if (!loanAmount || Number.isNaN(loanAmount) || loanAmount <= 0) {
    errors.loanAmount = 'Loan amount must be greater than zero';
  } else if (loanType && loanAmount < Number(loanType.minLoanAmount || 0)) {
    errors.loanAmount = `Minimum amount for ${loanType.loanName} is ${Number(
      loanType.minLoanAmount
    ).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}.`;
  } else if (loanType && loanAmount > Number(loanType.maxLoanAmount || 0)) {
    errors.loanAmount = `Maximum amount for ${loanType.loanName} is ${Number(
      loanType.maxLoanAmount
    ).toLocaleString('en-IN', { style: 'currency', currency: 'INR' })}.`;
  }

  if (!hasValue(form.tenureMonths)) {
    errors.tenureMonths = 'Tenure is required';
  } else if (!tenureMonths || Number.isNaN(tenureMonths) || tenureMonths < 1) {
    errors.tenureMonths = 'Tenure must be at least 1 month';
  } else if (loanType && tenureMonths > Number(loanType.maxTenureMonths || 0)) {
    errors.tenureMonths = `Tenure cannot exceed ${loanType.maxTenureMonths} months for ${loanType.loanName}.`;
  }

  return errors;
};

export const validateLoanPaymentPassword = (password = '') => {
  if (!hasValue(password)) {
    return 'Password is required to process EMI Payment';
  }

  return '';
};

export const validateLoanDecisionForm = (form = {}) => {
  const errors = {};

  if (!form.loanId) {
    errors.loanId = 'Loan ID is required';
  }

  if (typeof form.isApproved !== 'boolean') {
    errors.isApproved = 'Approval decision is required';
  }

  if (normalizeText(form.remarks).length > 500) {
    errors.remarks = 'Remarks cannot exceed 500 characters';
  }

  return errors;
};

export const validateDepositRequestForm = (form = {}) => {
  const errors = {};
  const amount = Number(form.amount);

  if (!hasValue(form.accountNumber)) {
    errors.accountNumber = 'Account number is required';
  }

  if (!hasValue(form.amount)) {
    errors.amount = 'Amount is required';
  } else if (!amount || Number.isNaN(amount) || amount <= 0) {
    errors.amount = 'Amount must be greater than zero';
  }

  if (normalizeText(form.remarks).length > 200) {
    errors.remarks = 'Remarks cannot exceed 200 characters';
  }

  return errors;
};

export const validateWithdrawalRequestForm = (form = {}) => {
  const errors = {};
  const amount = Number(form.amount);

  if (!hasValue(form.accountId)) {
    errors.accountId = 'Account is required';
  }

  if (!hasValue(form.amount)) {
    errors.amount = 'Amount is required';
  } else if (!amount || Number.isNaN(amount) || amount <= 0) {
    errors.amount = 'Amount must be greater than zero';
  }

  if (!hasValue(form.password)) {
    errors.password = 'Password is required for withdrawals';
  }

  return errors;
};

export const validateSelfTransferForm = (form = {}) => {
  const errors = {};
  const amount = Number(form.amount);

  if (!hasValue(form.fromAccountId)) {
    errors.fromAccountId = 'Source account is required';
  }

  if (!hasValue(form.toAccountId)) {
    errors.toAccountId = 'Destination account is required';
  } else if (String(form.fromAccountId) && String(form.fromAccountId) === String(form.toAccountId)) {
    errors.toAccountId = 'Source and destination accounts must be different.';
  }

  if (!hasValue(form.amount)) {
    errors.amount = 'Amount is required';
  } else if (!amount || Number.isNaN(amount) || amount <= 0) {
    errors.amount = 'Amount must be greater than zero';
  }

  if (normalizeText(form.remarks).length > 200) {
    errors.remarks = 'Remarks cannot exceed 200 characters';
  }

  if (!hasValue(form.password)) {
    errors.password = 'Password is required for transfers';
  }

  return errors;
};

export const validateAccountTransferForm = (form = {}) => {
  const errors = {};
  const amount = Number(form.amount);

  if (!hasValue(form.fromAccountId)) {
    errors.fromAccountId = 'Source account is required';
  }

  if (!hasValue(form.receiverAccountNumber)) {
    errors.receiverAccountNumber = 'Receiver account number is required';
  }

  if (!hasValue(form.receiverName)) {
    errors.receiverName = 'Receiver name is required';
  }

  if (!hasValue(form.bankName)) {
    errors.bankName = 'Bank name is required';
  }

  if (!hasValue(form.branchName)) {
    errors.branchName = 'Branch name is required';
  }

  if (!hasValue(form.amount)) {
    errors.amount = 'Amount is required';
  } else if (!amount || Number.isNaN(amount) || amount <= 0) {
    errors.amount = 'Amount must be greater than zero';
  }

  if (normalizeText(form.remarks).length > 200) {
    errors.remarks = 'Remarks cannot exceed 200 characters';
  }

  if (!hasValue(form.password)) {
    errors.password = 'Password is required for transfers';
  }

  return errors;
};

export const validateBeneficiaryTransferForm = (form = {}) => {
  const errors = {};
  const amount = Number(form.amount);

  if (!hasValue(form.fromAccountId)) {
    errors.fromAccountId = 'Source account is required';
  }

  if (!hasValue(form.beneficiaryId)) {
    errors.beneficiaryId = 'Select a beneficiary.';
  }

  if (!hasValue(form.amount)) {
    errors.amount = 'Amount is required';
  } else if (!amount || Number.isNaN(amount) || amount <= 0) {
    errors.amount = 'Amount must be greater than zero';
  }

  if (normalizeText(form.remarks).length > 200) {
    errors.remarks = 'Remarks cannot exceed 200 characters';
  }

  if (!hasValue(form.password)) {
    errors.password = 'Password is required for transfers';
  }

  return errors;
};

export const validateEmployeeForm = (form = {}) => {
  const errors = {};

  if (!hasValue(form.firstName)) {
    errors.firstName = 'First name is required';
  } else if (normalizeText(form.firstName).length < 2 || normalizeText(form.firstName).length > 50) {
    errors.firstName = 'First name must be between 2 and 50 characters';
  }

  if (!hasValue(form.lastName)) {
    errors.lastName = 'Last name is required';
  } else if (normalizeText(form.lastName).length < 2 || normalizeText(form.lastName).length > 50) {
    errors.lastName = 'Last name must be between 2 and 50 characters';
  }

  if (!hasValue(form.email)) {
    errors.email = 'Email is required';
  } else if (!EMAIL_REGEX.test(normalizeText(form.email))) {
    errors.email = 'Invalid email address';
  } else if (normalizeText(form.email).length > 100) {
    errors.email = 'Email cannot exceed 100 characters';
  }

  if (!hasValue(form.password)) {
    errors.password = 'Password is required.';
  } else if (String(form.password).length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  if (!hasValue(form.phoneNumber)) {
    errors.phoneNumber = 'Phone number is required';
  } else if (!PHONE_REGEX.test(normalizeText(form.phoneNumber))) {
    errors.phoneNumber = 'Phone number must be between 10 and 15 digits';
  }

  if (!hasValue(form.gender)) {
    errors.gender = 'Gender is required';
  }

  if (!hasValue(form.dateOfBirth)) {
    errors.dateOfBirth = 'Date of birth is required';
  }

  return errors;
};
