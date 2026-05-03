import { useEffect, useMemo, useState } from 'react';

import PasswordField from 'components/common/PasswordField';
import AppShellLayout from 'layouts/AppShellLayout';
import { branchService } from 'services/branchService';
import { customerBeneficiaryService } from 'services/customerBeneficiaryService';
import { formatNumber } from 'utils/formatters';
import { validateBeneficiaryForm } from 'utils/formValidation';
import {
  getBankDisplayId,
  getBeneficiaryDisplayId,
  getBranchDisplayId,
} from 'utils/referenceIds';

const INITIAL_FORM = {
  beneficiaryName: '',
  accountNumber: '',
  bankId: '',
  branchId: '',
  password: '',
};

const formatDateTime = (value, fallback = 'N/A') => {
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

function CustomerBeneficiariesPage() {
  const [beneficiaryState, setBeneficiaryState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [banksState, setBanksState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [branchesState, setBranchesState] = useState({
    isLoading: false,
    errorMessage: '',
    items: [],
  });
  const [formState, setFormState] = useState({
    isSubmitting: false,
    errorMessage: '',
    successMessage: '',
    form: INITIAL_FORM,
  });
  const [formErrors, setFormErrors] = useState({});
  const [formTouched, setFormTouched] = useState({});

  useEffect(() => {
    let isMounted = true;

    const loadBeneficiaries = async () => {
      setBeneficiaryState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await customerBeneficiaryService.getMyBeneficiaries({
          page: 1,
          pageSize: 100,
        });

        if (!isMounted) {
          return;
        }

        setBeneficiaryState({
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setBeneficiaryState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load beneficiaries.',
          items: [],
        });
      }
    };

    const loadBanks = async () => {
      setBanksState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await branchService.getBanks({ page: 1, pageSize: 100 });

        if (!isMounted) {
          return;
        }

        setBanksState({
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setBanksState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load banks.',
          items: [],
        });
      }
    };

    loadBeneficiaries();
    loadBanks();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!formState.form.bankId) {
      setBranchesState({
        isLoading: false,
        errorMessage: '',
        items: [],
      });
      return;
    }

    let isMounted = true;

    const loadBranches = async () => {
      setBranchesState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await branchService.getBranchesByBank(formState.form.bankId, {
          page: 1,
          pageSize: 100,
        });

        if (!isMounted) {
          return;
        }

        setBranchesState({
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setBranchesState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load branches.',
          items: [],
        });
      }
    };

    loadBranches();

    return () => {
      isMounted = false;
    };
  }, [formState.form.bankId]);

  const selectedBank = banksState.items.find(
    (item) => String(item.bankId) === String(formState.form.bankId)
  );
  const selectedBranch = branchesState.items.find(
    (item) => String(item.branchId) === String(formState.form.branchId)
  );

  const overviewCards = useMemo(() => {
    const distinctBanks = new Set(beneficiaryState.items.map((item) => item.bankName)).size;

    return [
      {
        label: 'Saved Beneficiaries',
        value: formatNumber(beneficiaryState.items.length),
        note: 'Beneficiaries currently linked to your profile',
      },
      {
        label: 'Banks Covered',
        value: formatNumber(distinctBanks),
        note: 'Different banks represented in saved beneficiaries',
      },
      {
        label: 'Latest Added',
        value: beneficiaryState.items[0]?.beneficiaryName || 'N/A',
        note: beneficiaryState.items[0]
          ? formatDateTime(beneficiaryState.items[0].addedAt)
          : 'No beneficiaries yet',
      },
    ];
  }, [beneficiaryState.items]);

  const handleFormChange = (field, value) => {
    const nextForm = {
      ...formState.form,
      [field]: value,
      ...(field === 'bankId' ? { branchId: '' } : {}),
    };

    setFormState((current) => ({
      ...current,
      errorMessage: '',
      successMessage: '',
      form: nextForm,
    }));
    setFormErrors(validateBeneficiaryForm(nextForm));
  };

  const handleFormBlur = (field) => {
    setFormTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setFormErrors(validateBeneficiaryForm(formState.form));
  };

  const refreshBeneficiaries = async () => {
    setBeneficiaryState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
    }));

    try {
      const response = await customerBeneficiaryService.getMyBeneficiaries({
        page: 1,
        pageSize: 100,
      });

      setBeneficiaryState({
        isLoading: false,
        errorMessage: '',
        items: response.items || [],
      });
    } catch (error) {
      setBeneficiaryState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: error.message || 'Unable to refresh beneficiaries.',
      }));
    }
  };

  const handleAddBeneficiary = async (event) => {
    event.preventDefault();

    const validationErrors = validateBeneficiaryForm(formState.form);

    if (Object.keys(validationErrors).length) {
      setFormTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setFormErrors(validationErrors);
      setFormState((current) => ({
        ...current,
        errorMessage: Object.values(validationErrors).find(Boolean) || '',
      }));
      return;
    }

    const payload = {
      beneficiaryName: formState.form.beneficiaryName.trim(),
      accountNumber: formState.form.accountNumber.trim().toUpperCase(),
      bankName: selectedBank.bankName,
      branchName: selectedBranch.branchName,
      ifscCode: selectedBranch.ifscCode,
      password: formState.form.password,
    };

    setFormState((current) => ({
      ...current,
      isSubmitting: true,
      errorMessage: '',
      successMessage: '',
    }));

    try {
      const response = await customerBeneficiaryService.addBeneficiary(payload);

      setFormState({
        isSubmitting: false,
        errorMessage: '',
        successMessage: `${response.beneficiaryName} added successfully.`,
        form: INITIAL_FORM,
      });
      setFormErrors({});
      setFormTouched({});
      setBranchesState({
        isLoading: false,
        errorMessage: '',
        items: [],
      });
      await refreshBeneficiaries();
    } catch (error) {
      setFormState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: error.message || 'Unable to add beneficiary.',
        successMessage: '',
      }));
    }
  };

  const handleDeleteBeneficiary = async (beneficiary) => {
    try {
      const response = await customerBeneficiaryService.deleteBeneficiary(beneficiary.beneficiaryId);

      setFormState((current) => ({
        ...current,
        errorMessage: '',
        successMessage: response.message || `${beneficiary.beneficiaryName} removed successfully.`,
      }));
      await refreshBeneficiaries();
    } catch (error) {
      setFormState((current) => ({
        ...current,
        errorMessage: error.message || 'Unable to remove beneficiary.',
        successMessage: '',
      }));
    }
  };

  const visibleFormErrors = Object.fromEntries(
    Object.entries(formErrors).map(([field, value]) => [field, formTouched[field] ? value : ''])
  );

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <h1 className="fw-bold mb-2 text-dark">Beneficiaries</h1>
          <p className="mb-0 text-secondary fs-5">
            Add, review, and remove saved beneficiaries before using beneficiary transfers.
          </p>
        </section>

        <section className="row g-4">
          {overviewCards.map((item) => (
            <div className="col-12 col-md-6 col-xl-4" key={item.label}>
              <article className="card border-0 shadow-sm rounded-4 h-100">
                <div className="card-body p-4">
                  <div className="small text-secondary mb-1">{item.label}</div>
                  <div className="fw-bold text-dark fs-2 mb-2">{item.value}</div>
                  <div className="text-secondary">{item.note}</div>
                </div>
              </article>
            </div>
          ))}
        </section>

        <section className="row g-4">
          <div className="col-12 col-xl-5">
            <article className="card border-0 shadow-sm rounded-4 h-100">
              <div className="card-body p-4">
                <h2 className="h4 fw-bold text-dark mb-1">Add Beneficiary</h2>
                <p className="mb-4 text-secondary">
                  Enter beneficiary details and select the bank and branch to fetch the IFSC code automatically.
                </p>

                {formState.successMessage ? (
                  <div className="alert alert-success rounded-4 border-0">
                    {formState.successMessage}
                  </div>
                ) : null}

                {formState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0">
                    {formState.errorMessage}
                  </div>
                ) : null}

                {banksState.errorMessage ? (
                  <div className="alert alert-warning rounded-4 border-0">
                    {banksState.errorMessage}
                  </div>
                ) : null}

                {branchesState.errorMessage ? (
                  <div className="alert alert-warning rounded-4 border-0">
                    {branchesState.errorMessage}
                  </div>
                ) : null}

                <form onSubmit={handleAddBeneficiary} className="d-grid gap-3">
                  <input
                    type="text"
                    className={`form-control form-control-lg rounded-4 ${
                      visibleFormErrors.beneficiaryName ? 'is-invalid' : ''
                    }`}
                    value={formState.form.beneficiaryName}
                    onChange={(event) => handleFormChange('beneficiaryName', event.target.value)}
                    onBlur={() => handleFormBlur('beneficiaryName')}
                    placeholder="Beneficiary name"
                  />
                  {visibleFormErrors.beneficiaryName ? (
                    <div className="invalid-feedback d-block">{visibleFormErrors.beneficiaryName}</div>
                  ) : null}

                  <input
                    type="text"
                    className={`form-control form-control-lg rounded-4 ${
                      visibleFormErrors.accountNumber ? 'is-invalid' : ''
                    }`}
                    value={formState.form.accountNumber}
                    onChange={(event) => handleFormChange('accountNumber', event.target.value.toUpperCase())}
                    onBlur={() => handleFormBlur('accountNumber')}
                    placeholder="Beneficiary account number"
                  />
                  {visibleFormErrors.accountNumber ? (
                    <div className="invalid-feedback d-block">{visibleFormErrors.accountNumber}</div>
                  ) : null}

                  <select
                    className={`form-select form-select-lg rounded-4 ${
                      visibleFormErrors.bankId ? 'is-invalid' : ''
                    }`}
                    value={formState.form.bankId}
                    onChange={(event) => handleFormChange('bankId', event.target.value)}
                    onBlur={() => handleFormBlur('bankId')}
                    disabled={banksState.isLoading}
                  >
                    <option value="">Select bank</option>
                    {banksState.items.map((bank) => (
                      <option value={bank.bankId} key={bank.bankId}>
                        {bank.bankName}
                      </option>
                    ))}
                  </select>
                  {visibleFormErrors.bankId ? (
                    <div className="invalid-feedback d-block">{visibleFormErrors.bankId}</div>
                  ) : null}

                  <select
                    className={`form-select form-select-lg rounded-4 ${
                      visibleFormErrors.branchId ? 'is-invalid' : ''
                    }`}
                    value={formState.form.branchId}
                    onChange={(event) => handleFormChange('branchId', event.target.value)}
                    onBlur={() => handleFormBlur('branchId')}
                    disabled={!formState.form.bankId || branchesState.isLoading}
                  >
                    <option value="">Select branch</option>
                    {branchesState.items.map((branch) => (
                      <option value={branch.branchId} key={branch.branchId}>
                        {branch.branchName} ({branch.city})
                      </option>
                    ))}
                  </select>
                  {visibleFormErrors.branchId ? (
                    <div className="invalid-feedback d-block">{visibleFormErrors.branchId}</div>
                  ) : null}

                  <div className="rounded-4 border bg-body-tertiary p-3">
                    <div className="small text-secondary mb-1">Selected IFSC Code</div>
                    <div className="fw-semibold text-dark">{selectedBranch?.ifscCode || 'Select a branch to view IFSC'}</div>
                  </div>

                  <PasswordField
                    className={`form-control form-control-lg rounded-4 ${
                      visibleFormErrors.password ? 'is-invalid' : ''
                    }`}
                    value={formState.form.password}
                    onChange={(event) => handleFormChange('password', event.target.value)}
                    onBlur={() => handleFormBlur('password')}
                    placeholder="Enter your password to confirm"
                    autoComplete="current-password"
                  />
                  {visibleFormErrors.password ? (
                    <div className="invalid-feedback d-block">{visibleFormErrors.password}</div>
                  ) : null}

                  <button
                    type="submit"
                    className="btn btn-primary rounded-4 py-3 fw-semibold"
                    disabled={formState.isSubmitting}
                  >
                    {formState.isSubmitting ? 'Adding Beneficiary...' : 'Add Beneficiary'}
                  </button>
                </form>
              </div>
            </article>
          </div>

          <div className="col-12 col-xl-7">
            <article className="card border-0 shadow-sm rounded-4 h-100">
              <div className="card-body p-4">
                <div className="d-flex align-items-center justify-content-between gap-3 mb-4">
                  <div>
                    <h2 className="h4 fw-bold text-dark mb-1">Saved Beneficiaries</h2>
                    <p className="mb-0 text-secondary">
                      Review and remove saved beneficiaries from your profile.
                    </p>
                  </div>
                  <span className="badge text-bg-light rounded-pill px-3 py-2">
                    {beneficiaryState.items.length} saved
                  </span>
                </div>

                {beneficiaryState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0">
                    {beneficiaryState.errorMessage}
                  </div>
                ) : null}

                {beneficiaryState.isLoading ? (
                  <div className="d-flex justify-content-center py-5">
                    <div className="spinner-border text-primary" role="status" />
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table align-middle mb-0">
                      <thead className="table-light">
                        <tr>
                          <th className="py-3 fw-medium text-secondary">Beneficiary</th>
                          <th className="py-3 fw-medium text-secondary">Account</th>
                          <th className="py-3 fw-medium text-secondary">Bank / Branch</th>
                          <th className="py-3 fw-medium text-secondary">IFSC</th>
                          <th className="py-3 fw-medium text-secondary">Added</th>
                          <th className="py-3 fw-medium text-secondary text-end">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {beneficiaryState.items.length ? (
                          beneficiaryState.items.map((beneficiary) => (
                            <tr key={beneficiary.beneficiaryId}>
                              <td className="py-3">
                                <div className="fw-semibold text-dark">{beneficiary.beneficiaryName}</div>
                                {getBeneficiaryDisplayId(beneficiary) ? (
                                  <div className="small text-secondary">
                                    {getBeneficiaryDisplayId(beneficiary)}
                                  </div>
                                ) : null}
                              </td>
                              <td className="py-3 text-dark">{beneficiary.accountNumber}</td>
                              <td className="py-3 text-dark">
                                <div>{beneficiary.bankName}</div>
                                <div className="small text-secondary">{beneficiary.branchName}</div>
                                {getBankDisplayId(beneficiary) ? (
                                  <div className="small text-secondary">
                                    {getBankDisplayId(beneficiary)}
                                  </div>
                                ) : null}
                              </td>
                              <td className="py-3 text-dark">
                                <div>{beneficiary.ifscCode}</div>
                                {getBranchDisplayId(beneficiary) ? (
                                  <div className="small text-secondary">{getBranchDisplayId(beneficiary)}</div>
                                ) : null}
                              </td>
                              <td className="py-3 text-dark">{formatDateTime(beneficiary.addedAt)}</td>
                              <td className="py-3 text-end">
                                <button
                                  type="button"
                                  className="btn btn-outline-danger btn-sm rounded-4 px-3"
                                  onClick={() => handleDeleteBeneficiary(beneficiary)}
                                >
                                  Remove
                                </button>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan="6" className="py-5 text-center text-secondary">
                              No beneficiaries found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </article>
          </div>
        </section>
      </div>
    </AppShellLayout>
  );
}

export default CustomerBeneficiariesPage;
