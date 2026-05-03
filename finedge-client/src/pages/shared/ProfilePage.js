import { useEffect, useMemo, useState } from 'react';

import PasswordField from 'components/common/PasswordField';
import AppShellLayout from 'layouts/AppShellLayout';
import { useAuth } from 'hooks/useAuth';
import { customerAccountService } from 'services/customerAccountService';
import { profileService } from 'services/profileService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import { formatCurrency, getInitials } from 'utils/formatters';
import {
  validateAccountClosureForm,
  validateChangePasswordForm,
  validateProfileUpdateForm,
} from 'utils/formValidation';
import { getBranchDisplayId, getCustomerDisplayId } from 'utils/referenceIds';

const INITIAL_PASSWORD_FORM = {
  currentPassword: '',
  newPassword: '',
  confirmNewPassword: '',
};

const INITIAL_PROFILE_FORM = {
  phoneNumber: '',
  gender: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  nationality: '',
};

const INITIAL_CLOSURE_FORM = {
  accountId: '',
  reason: '',
  currentPassword: '',
};

const formatProfileDate = (value, fallback = 'N/A') => {
  if (!value) {
    return fallback;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(new Date(value));
};

const formatProfileDateTime = (value, fallback = 'N/A') => {
  if (!value) {
    return fallback;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
};

const createProfileFormFromData = (profile) => ({
  phoneNumber: profile?.phoneNumber || '',
  gender: profile?.gender || '',
  address: profile?.customerDetail?.address || '',
  city: profile?.customerDetail?.city || '',
  state: profile?.customerDetail?.state || '',
  pincode: profile?.customerDetail?.pincode || '',
  nationality: profile?.customerDetail?.nationality || '',
});

const isActiveClosureAccount = (account) => Boolean(account?.isActive) && !Boolean(account?.closeRequestedDate);

const isClosureRequestEligibleAccount = (account) =>
  isActiveClosureAccount(account) && !Boolean(account?.isCloseRequested);

function ProfilePage() {
  const { user } = useAuth();
  const [profileState, setProfileState] = useState({
    isLoading: true,
    errorMessage: '',
    data: null,
  });
  const [profileForm, setProfileForm] = useState(INITIAL_PROFILE_FORM);
  const [profileFormErrors, setProfileFormErrors] = useState({});
  const [profileTouched, setProfileTouched] = useState({});
  const [profileUpdateState, setProfileUpdateState] = useState({
    isSubmitting: false,
    successMessage: '',
    errorMessage: '',
    isEditing: false,
  });
  const [passwordForm, setPasswordForm] = useState(INITIAL_PASSWORD_FORM);
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordTouched, setPasswordTouched] = useState({});
  const [passwordState, setPasswordState] = useState({
    isSubmitting: false,
    successMessage: '',
    errorMessage: '',
  });
  const [customerAccountsState, setCustomerAccountsState] = useState({
    isLoading: false,
    errorMessage: '',
    items: [],
  });
  const [closureState, setClosureState] = useState({
    isOpen: false,
    step: 'form',
    isSubmitting: false,
    successMessage: '',
    errorMessage: '',
    form: INITIAL_CLOSURE_FORM,
  });
  const [closureErrors, setClosureErrors] = useState({});
  const [closureTouched, setClosureTouched] = useState({});
  const profile = profileState.data;
  const isCustomerProfile = Boolean(profile?.customerDetail || profile?.role === 'Customer');

  useEffect(() => {
    let isMounted = true;

    const loadProfile = async () => {
      setProfileState({
        isLoading: true,
        errorMessage: '',
        data: null,
      });

      try {
        const response = await profileService.getProfile();

        if (!isMounted) {
          return;
        }

        setProfileState({
          isLoading: false,
          errorMessage: '',
          data: response,
        });
        setProfileForm(createProfileFormFromData(response));
        setProfileFormErrors({});
        setProfileTouched({});
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setProfileState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load profile details.',
          data: null,
        });
      }
    };

    loadProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!isCustomerProfile) {
      return undefined;
    }

    let isMounted = true;

    const loadCustomerAccounts = async () => {
      setCustomerAccountsState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await customerAccountService.getMyAccounts({
          page: 1,
          pageSize: 100,
        });

        if (!isMounted) {
          return;
        }

        setCustomerAccountsState({
          isLoading: false,
          errorMessage: '',
          items: filterVisibleAccounts(response.items || []),
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setCustomerAccountsState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load customer accounts for closure requests.',
          items: [],
        });
      }
    };

    loadCustomerAccounts();

    return () => {
      isMounted = false;
    };
  }, [isCustomerProfile]);
  const fullName = useMemo(() => {
    if (!profile) {
      return user?.name || 'User';
    }

    return `${profile.firstName || ''} ${profile.lastName || ''}`.trim() || user?.name || 'User';
  }, [profile, user?.name]);
  const closureAccounts = useMemo(
    () => customerAccountsState.items.filter(isActiveClosureAccount),
    [customerAccountsState.items]
  );
  const closureEligibleAccounts = useMemo(
    () => closureAccounts.filter(isClosureRequestEligibleAccount),
    [closureAccounts]
  );
  const selectedClosureAccount = closureEligibleAccounts.find(
    (account) => String(account.accountId) === String(closureState.form.accountId)
  );

  const overviewFields = [
    { label: 'Full Name', value: fullName, editable: false },
    {
      label: profile?.role === 'Customer' ? 'Customer ID' : 'User ID',
      value: getCustomerDisplayId(profile || user || {}) || 'N/A',
      editable: false,
    },
    { label: 'Email', value: profile?.email || user?.email || 'N/A', editable: false },
    {
      label: 'Phone Number',
      value: profile?.phoneNumber || 'N/A',
      editable: true,
      field: 'phoneNumber',
      type: 'tel',
      placeholder: 'Enter 10-digit phone number',
    },
    { label: 'Role', value: profile?.role || user?.roles?.[0] || 'N/A', editable: false },
    {
      label: 'Gender',
      value: profile?.gender || 'N/A',
      editable: true,
      field: 'gender',
      type: 'select',
    },
    { label: 'Date of Birth', value: formatProfileDate(profile?.dateOfBirth), editable: false },
    { label: 'Last Login', value: formatProfileDateTime(profile?.lastLoginAt, 'No login yet'), editable: false },
    { label: 'Joined On', value: formatProfileDateTime(profile?.createdAt), editable: false },
  ];

  const customerFields = isCustomerProfile
    ? [
        { label: 'PAN Number', value: profile?.customerDetail?.panNumber || 'N/A', editable: false },
        {
          label: 'Aadhaar Number',
          value: profile?.customerDetail?.aadhaarNumber || 'N/A',
          editable: false,
        },
        {
          label: 'Address',
          value: profile?.customerDetail?.address || 'N/A',
          editable: true,
          field: 'address',
          type: 'text',
          placeholder: 'Enter address',
        },
        {
          label: 'City',
          value: profile?.customerDetail?.city || 'N/A',
          editable: true,
          field: 'city',
          type: 'text',
          placeholder: 'Enter city',
        },
        {
          label: 'State',
          value: profile?.customerDetail?.state || 'N/A',
          editable: true,
          field: 'state',
          type: 'text',
          placeholder: 'Enter state',
        },
        {
          label: 'Pincode',
          value: profile?.customerDetail?.pincode || 'N/A',
          editable: true,
          field: 'pincode',
          type: 'text',
          placeholder: 'Enter pincode',
        },
        {
          label: 'Nationality',
          value: profile?.customerDetail?.nationality || 'N/A',
          editable: true,
          field: 'nationality',
          type: 'text',
          placeholder: 'Enter nationality',
        },
      ]
    : [];

  const handleProfileFieldChange = (field, value) => {
    const nextProfileForm = {
      ...profileForm,
      [field]: value,
    };

    setProfileForm(nextProfileForm);
    setProfileFormErrors(validateProfileUpdateForm(nextProfileForm, isCustomerProfile));

    setProfileUpdateState((current) => ({
      ...current,
      successMessage: '',
      errorMessage: '',
    }));
  };

  const handleProfileFieldBlur = (field) => {
    setProfileTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setProfileFormErrors(validateProfileUpdateForm(profileForm, isCustomerProfile));
  };

  const handleProfileUpdate = async (event) => {
    event.preventDefault();

    const payload = {
      phoneNumber: profileForm.phoneNumber.trim(),
      gender: profileForm.gender,
      address: isCustomerProfile ? profileForm.address.trim() : undefined,
      city: isCustomerProfile ? profileForm.city.trim() : undefined,
      state: isCustomerProfile ? profileForm.state.trim() : undefined,
      pincode: isCustomerProfile ? profileForm.pincode.trim() : undefined,
      nationality: isCustomerProfile ? profileForm.nationality.trim() : undefined,
    };

    const validationErrors = validateProfileUpdateForm(profileForm, isCustomerProfile);

    if (Object.keys(validationErrors).length) {
      setProfileTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setProfileFormErrors(validationErrors);
      return;
    }

    setProfileUpdateState({
      isSubmitting: true,
      successMessage: '',
      errorMessage: '',
    });

    try {
      await profileService.updateProfile(payload);

      const refreshedProfile = await profileService.getProfile();

      setProfileState({
        isLoading: false,
        errorMessage: '',
        data: refreshedProfile,
      });
      setProfileForm(createProfileFormFromData(refreshedProfile));
      setProfileFormErrors({});
      setProfileTouched({});
      setProfileUpdateState({
        isSubmitting: false,
        successMessage: 'Profile details updated successfully.',
        errorMessage: '',
        isEditing: false,
      });
    } catch (error) {
      setProfileUpdateState({
        isSubmitting: false,
        successMessage: '',
        errorMessage: error.message || 'Unable to update profile details.',
        isEditing: true,
      });
    }
  };

  const handleStartEditing = () => {
    setProfileForm(createProfileFormFromData(profile));
    setProfileFormErrors({});
    setProfileTouched({});
    setProfileUpdateState((current) => ({
      ...current,
      isEditing: true,
      successMessage: '',
      errorMessage: '',
    }));
  };

  const handleCancelEditing = () => {
    setProfileForm(createProfileFormFromData(profile));
    setProfileFormErrors({});
    setProfileTouched({});
    setProfileUpdateState((current) => ({
      ...current,
      isEditing: false,
      successMessage: '',
      errorMessage: '',
    }));
  };

  const handlePasswordFieldChange = (field, value) => {
    const nextPasswordForm = {
      ...passwordForm,
      [field]: value,
    };

    setPasswordForm(nextPasswordForm);
    setPasswordErrors(validateChangePasswordForm(nextPasswordForm));

    setPasswordState((current) => ({
      ...current,
      successMessage: '',
      errorMessage: '',
    }));
  };

  const handlePasswordFieldBlur = (field) => {
    setPasswordTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setPasswordErrors(validateChangePasswordForm(passwordForm));
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();

    const validationErrors = validateChangePasswordForm(passwordForm);

    if (Object.keys(validationErrors).length) {
      setPasswordTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setPasswordErrors(validationErrors);
      return;
    }

    setPasswordState({
      isSubmitting: true,
      successMessage: '',
      errorMessage: '',
    });

    try {
      await profileService.changePassword(passwordForm);
      setPasswordForm(INITIAL_PASSWORD_FORM);
      setPasswordErrors({});
      setPasswordTouched({});
      setPasswordState({
        isSubmitting: false,
        successMessage: 'Password updated successfully.',
        errorMessage: '',
      });
    } catch (error) {
      setPasswordState({
        isSubmitting: false,
        successMessage: '',
        errorMessage: error.message || 'Unable to change password.',
      });
    }
  };

  const openClosureModal = () => {
    setClosureState({
      isOpen: true,
      step: 'form',
      isSubmitting: false,
      successMessage: '',
      errorMessage: '',
      form: INITIAL_CLOSURE_FORM,
    });
    setClosureErrors({});
    setClosureTouched({});
  };

  const closeClosureModal = () => {
    setClosureState({
      isOpen: false,
      step: 'form',
      isSubmitting: false,
      successMessage: '',
      errorMessage: '',
      form: INITIAL_CLOSURE_FORM,
    });
    setClosureErrors({});
    setClosureTouched({});
  };

  const handleClosureFieldChange = (field, value) => {
    const nextForm = {
      ...closureState.form,
      [field]: value,
    };

    setClosureState((current) => ({
      ...current,
      errorMessage: '',
      successMessage: '',
      form: nextForm,
    }));
    setClosureErrors(validateAccountClosureForm(nextForm));
  };

  const handleClosureFieldBlur = (field) => {
    setClosureTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setClosureErrors(validateAccountClosureForm(closureState.form));
  };

  const handleClosureContinue = (event) => {
    event.preventDefault();
    const validationErrors = validateAccountClosureForm(closureState.form);

    if (Object.keys(validationErrors).length) {
      setClosureTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setClosureErrors(validationErrors);
      setClosureState((current) => ({
        ...current,
        errorMessage: Object.values(validationErrors).find(Boolean) || '',
      }));
      return;
    }

    setClosureTouched({});

    setClosureState((current) => ({
      ...current,
      step: 'confirm',
      errorMessage: '',
    }));
  };

  const handleClosureSubmit = async () => {
    if (!selectedClosureAccount) {
      setClosureState((current) => ({
        ...current,
        errorMessage: 'Select a valid account before continuing.',
        step: 'form',
      }));
      return;
    }

    setClosureState((current) => ({
      ...current,
      isSubmitting: true,
      errorMessage: '',
      successMessage: '',
    }));

    try {
      const response = await customerAccountService.requestClosure(selectedClosureAccount.accountId, {
        password: closureState.form.currentPassword.trim(),
      });

      setClosureState((current) => ({
        ...current,
        isSubmitting: false,
        successMessage: response.message || 'Closure request submitted successfully.',
      }));

      const refreshedAccounts = await customerAccountService.getMyAccounts({ page: 1, pageSize: 100 });
      setCustomerAccountsState({
        isLoading: false,
        errorMessage: '',
        items: filterVisibleAccounts(refreshedAccounts.items || []),
      });
    } catch (error) {
      setClosureState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: error.message || 'Unable to submit account closure request.',
      }));
    }
  };

  const visibleProfileErrors = Object.fromEntries(
    Object.entries(profileFormErrors).map(([field, value]) => [field, profileTouched[field] ? value : ''])
  );
  const visiblePasswordErrors = Object.fromEntries(
    Object.entries(passwordErrors).map(([field, value]) => [field, passwordTouched[field] ? value : ''])
  );
  const visibleClosureErrors = Object.fromEntries(
    Object.entries(closureErrors).map(([field, value]) => [field, closureTouched[field] ? value : ''])
  );

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div>
            <h1 className="fw-bold mb-2 text-dark">Profile</h1>
            <p className="mb-0 text-secondary fs-5">
              Review your account details and keep your password secure.
            </p>
          </div>
        </section>

        {profileState.errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0 mb-0">
            {profileState.errorMessage}
          </div>
        ) : null}

        {profileState.isLoading ? (
          <div className="bg-white rounded-4 shadow-sm border d-flex justify-content-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          <>
            <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
              <div className="card-body p-4 p-lg-5">
                <div className="row g-4 align-items-center">
                  <div className="col-12 col-xl-4">
                    <div className="rounded-4 border bg-body-tertiary h-100 p-4 d-flex flex-column align-items-center text-center">
                      {profile?.profileImageUrl ? (
                        <img
                          src={profile.profileImageUrl}
                          alt={fullName}
                          className="rounded-circle object-fit-cover mb-3"
                          style={{ width: '104px', height: '104px' }}
                        />
                      ) : (
                        <div
                          className="rounded-circle d-flex align-items-center justify-content-center fw-bold text-white bg-primary bg-gradient mb-3"
                          style={{ width: '104px', height: '104px', fontSize: '2rem' }}
                        >
                          {getInitials(fullName)}
                        </div>
                      )}
                      <h2 className="h3 fw-bold text-dark mb-1">{fullName}</h2>
                      <div className="text-secondary mb-3">{profile?.role || 'User'}</div>
                      <span
                        className={`badge rounded-pill px-3 py-2 ${
                          profile?.isActive ? 'text-success bg-success-subtle' : 'text-danger bg-danger-subtle'
                        }`}
                      >
                        {profile?.isActive ? 'Active Account' : 'Inactive Account'}
                      </span>
                    </div>
                  </div>

                  <div className="col-12 col-xl-8">
                    <form onSubmit={handleProfileUpdate}>
                      <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                        <div>
                          <h2 className="h4 fw-bold text-dark mb-1">Profile Details</h2>
                          <p className="mb-0 text-secondary">
                            Only profile fields that are allowed to change become editable.
                          </p>
                        </div>
                        <div className="d-flex flex-wrap gap-2">
                          {profileUpdateState.isEditing ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-light border rounded-4 px-4 py-2"
                                onClick={handleCancelEditing}
                                disabled={profileUpdateState.isSubmitting}
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                className="btn btn-info text-white rounded-4 px-4 py-2 fw-semibold"
                                disabled={profileUpdateState.isSubmitting}
                              >
                                <i
                                  className={`bi ${
                                    profileUpdateState.isSubmitting ? 'bi-arrow-repeat' : 'bi-save'
                                  } me-2`}
                                />
                                {profileUpdateState.isSubmitting ? 'Saving Changes...' : 'Save Changes'}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-outline-info rounded-4 px-4 py-2 fw-semibold"
                              onClick={handleStartEditing}
                            >
                              <i className="bi bi-pencil-square me-2" />
                              Update Profile
                            </button>
                          )}
                        </div>
                      </div>

                      {profileUpdateState.successMessage ? (
                        <div className="alert alert-success rounded-4 border-0">
                          {profileUpdateState.successMessage}
                        </div>
                      ) : null}

                      {profileUpdateState.errorMessage ? (
                        <div className="alert alert-danger rounded-4 border-0">
                          {profileUpdateState.errorMessage}
                        </div>
                      ) : null}

                      <div className="row g-3">
                        {overviewFields.map((item) => (
                          <div className="col-12 col-md-6" key={item.label}>
                            <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                              <div className="small text-secondary mb-1">{item.label}</div>
                              {profileUpdateState.isEditing && item.editable ? (
                                <>
                                  {item.type === 'select' ? (
                                    <select
                                      className={`form-select rounded-4 ${
                                        visibleProfileErrors[item.field] ? 'is-invalid' : ''
                                      }`}
                                      value={profileForm[item.field]}
                                      onChange={(event) =>
                                        handleProfileFieldChange(item.field, event.target.value)
                                      }
                                      onBlur={() => handleProfileFieldBlur(item.field)}
                                    >
                                      <option value="">Select gender</option>
                                      <option value="Male">Male</option>
                                      <option value="Female">Female</option>
                                      <option value="Other">Other</option>
                                    </select>
                                  ) : (
                                    <input
                                      type={item.type}
                                      className={`form-control rounded-4 ${
                                        visibleProfileErrors[item.field] ? 'is-invalid' : ''
                                      }`}
                                      value={profileForm[item.field]}
                                      onChange={(event) =>
                                        handleProfileFieldChange(
                                          item.field,
                                          item.field === 'phoneNumber'
                                            ? event.target.value.replace(/\D/g, '').slice(0, 15)
                                            : event.target.value
                                        )
                                      }
                                      onBlur={() => handleProfileFieldBlur(item.field)}
                                      placeholder={item.placeholder}
                                    />
                                  )}
                                  {visibleProfileErrors[item.field] ? (
                                    <div className="invalid-feedback d-block">
                                      {visibleProfileErrors[item.field]}
                                    </div>
                                  ) : null}
                                </>
                              ) : (
                                <div className="fw-semibold text-dark">{item.value}</div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>

                      {customerFields.length ? (
                        <>
                          <div className="border-top my-4" />
                          <div className="mb-3">
                            <h3 className="h5 fw-bold text-dark mb-1">Customer Details</h3>
                            <p className="mb-0 text-secondary">
                              Identity and address information linked to your profile.
                            </p>
                          </div>
                          <div className="row g-3">
                            {customerFields.map((item) => (
                              <div className="col-12 col-md-6" key={item.label}>
                                <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                                  <div className="small text-secondary mb-1">{item.label}</div>
                                  {profileUpdateState.isEditing && item.editable ? (
                                    <>
                                      <input
                                        type="text"
                                        className={`form-control rounded-4 ${
                                          visibleProfileErrors[item.field] ? 'is-invalid' : ''
                                        }`}
                                        value={profileForm[item.field]}
                                        onChange={(event) =>
                                          handleProfileFieldChange(
                                            item.field,
                                            item.field === 'pincode'
                                              ? event.target.value.replace(/\D/g, '').slice(0, 6)
                                              : event.target.value
                                          )
                                        }
                                        onBlur={() => handleProfileFieldBlur(item.field)}
                                        placeholder={item.placeholder}
                                      />
                                      {visibleProfileErrors[item.field] ? (
                                        <div className="invalid-feedback d-block">
                                          {visibleProfileErrors[item.field]}
                                        </div>
                                      ) : null}
                                    </>
                                  ) : (
                                    <div className="fw-semibold text-dark">{item.value}</div>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </>
                      ) : null}
                    </form>
                  </div>
                </div>
              </div>
            </section>

            <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
              <div className="card-body p-4">
                <div className="mb-4">
                  <h2 className="h4 fw-bold text-dark mb-1">Change Password</h2>
                  <p className="mb-0 text-secondary">
                    Use your current password to set a new secure password for this account.
                  </p>
                </div>

                {passwordState.successMessage ? (
                  <div className="alert alert-success rounded-4 border-0">
                    {passwordState.successMessage}
                  </div>
                ) : null}

                {passwordState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0">
                    {passwordState.errorMessage}
                  </div>
                ) : null}

                <form onSubmit={handlePasswordSubmit}>
                  <div className="row g-3">
                    <div className="col-12 col-lg-4">
                      <label className="form-label fw-medium text-dark">Current Password</label>
                      <PasswordField
                        className={`form-control rounded-4 py-3 ${
                          visiblePasswordErrors.currentPassword ? 'is-invalid' : ''
                        }`}
                        value={passwordForm.currentPassword}
                        onChange={(event) =>
                          handlePasswordFieldChange('currentPassword', event.target.value)
                        }
                        onBlur={() => handlePasswordFieldBlur('currentPassword')}
                        autoComplete="current-password"
                      />
                      {visiblePasswordErrors.currentPassword ? (
                        <div className="invalid-feedback d-block">{visiblePasswordErrors.currentPassword}</div>
                      ) : null}
                    </div>

                    <div className="col-12 col-lg-4">
                      <label className="form-label fw-medium text-dark">New Password</label>
                      <PasswordField
                        className={`form-control rounded-4 py-3 ${
                          visiblePasswordErrors.newPassword ? 'is-invalid' : ''
                        }`}
                        value={passwordForm.newPassword}
                        onChange={(event) =>
                          handlePasswordFieldChange('newPassword', event.target.value)
                        }
                        onBlur={() => handlePasswordFieldBlur('newPassword')}
                        autoComplete="new-password"
                      />
                      {visiblePasswordErrors.newPassword ? (
                        <div className="invalid-feedback d-block">{visiblePasswordErrors.newPassword}</div>
                      ) : null}
                    </div>

                    <div className="col-12 col-lg-4">
                      <label className="form-label fw-medium text-dark">Confirm New Password</label>
                      <PasswordField
                        className={`form-control rounded-4 py-3 ${
                          visiblePasswordErrors.confirmNewPassword ? 'is-invalid' : ''
                        }`}
                        value={passwordForm.confirmNewPassword}
                        onChange={(event) =>
                          handlePasswordFieldChange('confirmNewPassword', event.target.value)
                        }
                        onBlur={() => handlePasswordFieldBlur('confirmNewPassword')}
                        autoComplete="new-password"
                      />
                      {visiblePasswordErrors.confirmNewPassword ? (
                        <div className="invalid-feedback d-block">{visiblePasswordErrors.confirmNewPassword}</div>
                      ) : null}
                    </div>
                  </div>

                  <div className="pt-4 d-flex justify-content-end">
                    <button
                      type="submit"
                      className="btn btn-info text-white rounded-4 px-4 py-3 fw-semibold"
                      disabled={passwordState.isSubmitting}
                    >
                      <i
                        className={`bi ${
                          passwordState.isSubmitting ? 'bi-arrow-repeat' : 'bi-shield-lock'
                        } me-2`}
                      />
                      {passwordState.isSubmitting ? 'Updating Password...' : 'Update Password'}
                    </button>
                  </div>
                </form>
              </div>
            </section>

            {isCustomerProfile ? (
              <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
                <div className="card-body p-4">
                  <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
                    <div>
                      <h2 className="h4 fw-bold text-dark mb-1">Account Closure Request</h2>
                      <p className="mb-0 text-secondary">
                        Closure requests require your reason, password confirmation, and a final review before submission.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-danger rounded-4 px-4 py-2 fw-semibold"
                      onClick={openClosureModal}
                      disabled={customerAccountsState.isLoading || !closureEligibleAccounts.length}
                    >
                      <i className="bi bi-x-octagon me-2" />
                      Request Account Closure
                    </button>
                  </div>

                  {customerAccountsState.errorMessage ? (
                    <div className="alert alert-danger rounded-4 border-0">
                      {customerAccountsState.errorMessage}
                    </div>
                  ) : null}

                  {customerAccountsState.isLoading ? (
                    <div className="d-flex justify-content-center py-4">
                      <div className="spinner-border text-primary" role="status" />
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-medium text-secondary">Account</th>
                            <th className="py-3 fw-medium text-secondary">Branch</th>
                            <th className="py-3 fw-medium text-secondary text-end">Available Balance</th>
                            <th className="py-3 fw-medium text-secondary">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {closureAccounts.length ? (
                            closureAccounts.map((account) => (
                              <tr key={account.accountId}>
                                <td className="py-3">
                                  <div className="fw-semibold text-dark">{account.accountNumber}</div>
                                  <div className="text-secondary">{account.accountType}</div>
                                </td>
                                <td className="py-3 text-dark">
                                  <div>{account.branchName}</div>
                                  {getBranchDisplayId(account) ? (
                                    <div className="small text-secondary">{getBranchDisplayId(account)}</div>
                                  ) : null}
                                  <div className="small text-secondary">{account.ifscCode}</div>
                                </td>
                                <td className="py-3 text-end fw-semibold text-dark">
                                  {formatCurrency(account.availableBalance)}
                                </td>
                                <td className="py-3 text-dark">
                                  {account.isCloseRequested
                                    ? 'Closure Requested'
                                    : account.isActive
                                      ? 'Active'
                                      : account.closeRequestedDate
                                        ? 'Closed'
                                        : 'Pending Approval'}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="4" className="py-4 text-center text-secondary">
                                No active accounts are currently available for closure review.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>

      <div
        className={`modal fade ${closureState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={closureState.isOpen ? 'true' : 'false'}
        style={{ backgroundColor: closureState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent' }}
      >
        <div className="modal-dialog modal-lg modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Request Account Closure</h2>
                <p className="mb-0 text-secondary">
                  Review carefully before submitting an account closure request.
                </p>
              </div>
              <button type="button" className="btn-close" aria-label="Close" onClick={closeClosureModal} />
            </div>

            <div className="modal-body pt-4">
              {closureState.successMessage ? (
                <div className="alert alert-success rounded-4 border-0">
                  {closureState.successMessage}
                </div>
              ) : null}

              {closureState.errorMessage ? (
                <div className="alert alert-danger rounded-4 border-0">
                  {closureState.errorMessage}
                </div>
              ) : null}

              {closureState.step === 'form' ? (
                <form className="row g-3" onSubmit={handleClosureContinue}>
                  <div className="col-12">
                    <label className="form-label text-secondary">Select Account</label>
                    <select
                      className={`form-select form-select-lg ${
                        visibleClosureErrors.accountId ? 'is-invalid' : ''
                      }`}
                      value={closureState.form.accountId}
                      onChange={(event) => handleClosureFieldChange('accountId', event.target.value)}
                      onBlur={() => handleClosureFieldBlur('accountId')}
                    >
                      <option value="">Choose an account</option>
                      {closureEligibleAccounts.map((account) => (
                          <option value={account.accountId} key={account.accountId}>
                            {account.accountNumber}
                            {getBranchDisplayId(account)
                              ? ` | ${getBranchDisplayId(account)}`
                              : ''}
                            {' | '}Available {formatCurrency(account.availableBalance)}
                          </option>
                      ))}
                    </select>
                    {visibleClosureErrors.accountId ? (
                      <div className="invalid-feedback d-block">{visibleClosureErrors.accountId}</div>
                    ) : null}
                  </div>

                  <div className="col-12">
                    <label className="form-label text-secondary">Reason for Closure</label>
                    <textarea
                      className={`form-control rounded-4 ${visibleClosureErrors.reason ? 'is-invalid' : ''}`}
                      rows="4"
                      value={closureState.form.reason}
                      onChange={(event) => handleClosureFieldChange('reason', event.target.value)}
                      onBlur={() => handleClosureFieldBlur('reason')}
                      placeholder="Tell us why you want to close this account"
                    />
                    {visibleClosureErrors.reason ? (
                      <div className="invalid-feedback d-block">{visibleClosureErrors.reason}</div>
                    ) : null}
                  </div>

                  <div className="col-12">
                    <label className="form-label text-secondary">Current Password</label>
                    <PasswordField
                      className={`form-control form-control-lg rounded-4 ${
                        visibleClosureErrors.currentPassword ? 'is-invalid' : ''
                      }`}
                      value={closureState.form.currentPassword}
                      onChange={(event) => handleClosureFieldChange('currentPassword', event.target.value)}
                      onBlur={() => handleClosureFieldBlur('currentPassword')}
                      placeholder="Enter your current password"
                      autoComplete="current-password"
                    />
                    {visibleClosureErrors.currentPassword ? (
                      <div className="invalid-feedback d-block">{visibleClosureErrors.currentPassword}</div>
                    ) : null}
                  </div>

                  <div className="col-12">
                    <div className="rounded-4 border bg-body-tertiary p-3 text-secondary">
                      Closure is only possible when the selected account balance is zero. If funds remain, the bank will ask you to withdraw or transfer them first.
                    </div>
                  </div>

                  <div className="col-12 d-flex justify-content-end gap-2">
                    <button type="button" className="btn btn-outline-secondary rounded-4 px-4" onClick={closeClosureModal}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-danger rounded-4 px-4">
                      Continue
                    </button>
                  </div>
                </form>
              ) : (
                <div className="d-grid gap-4">
                  <div className="rounded-4 border border-danger-subtle bg-danger-subtle p-4">
                    <div className="fw-bold text-danger-emphasis mb-2">Final Confirmation Required</div>
                    <div className="text-dark">
                      You are requesting closure for <span className="fw-semibold">{selectedClosureAccount?.accountNumber || 'the selected account'}</span>.
                      Once the account is closed, it cannot be reopened again. You would need to create a new account separately.
                    </div>
                  </div>

                  <div className="rounded-4 border bg-body-tertiary p-4">
                    <div className="small text-secondary mb-1">Reason</div>
                    <div className="fw-semibold text-dark">{closureState.form.reason}</div>
                  </div>

                  <div className="d-flex justify-content-end gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-secondary rounded-4 px-4"
                      onClick={() =>
                        setClosureState((current) => ({
                          ...current,
                          step: 'form',
                          errorMessage: '',
                        }))
                      }
                      disabled={closureState.isSubmitting}
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger rounded-4 px-4"
                      onClick={handleClosureSubmit}
                      disabled={closureState.isSubmitting}
                    >
                      {closureState.isSubmitting ? 'Submitting...' : 'Yes, Request Closure'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShellLayout>
  );
}

export default ProfilePage;
