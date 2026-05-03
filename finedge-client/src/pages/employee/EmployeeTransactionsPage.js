import { useEffect, useMemo, useState } from 'react';

import AppShellLayout from 'layouts/AppShellLayout';
import { employeeTransactionService } from 'services/employeeTransactionService';
import { formatCurrency } from 'utils/formatters';
import { validateDepositRequestForm } from 'utils/formValidation';
import { getTransactionDisplayId } from 'utils/referenceIds';

const INITIAL_DEPOSIT_FORM = {
  accountNumber: '',
  amount: '',
  remarks: '',
};
const ACTIVITY_STORAGE_KEY = 'employee-transaction-desk-activity';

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

const getStatusBadgeClass = (status = '') => {
  const normalizedStatus = status.toLowerCase();

  if (normalizedStatus.includes('completed') || normalizedStatus.includes('verified')) {
    return 'text-success bg-success-subtle';
  }

  if (normalizedStatus.includes('pending')) {
    return 'text-warning bg-warning-subtle';
  }

  if (normalizedStatus.includes('failed') || normalizedStatus.includes('rejected') || normalizedStatus.includes('expired')) {
    return 'text-danger bg-danger-subtle';
  }

  return 'text-primary bg-primary-subtle';
};

const isWithdrawalTokenDisbursable = (details) =>
  Boolean(details) &&
  details.status === 'Pending' &&
  (!details.expiresAt || new Date(details.expiresAt).getTime() > Date.now());

const isSameCalendarDay = (firstValue, secondValue) => {
  if (!firstValue || !secondValue) {
    return false;
  }

  const firstDate = new Date(firstValue);
  const secondDate = new Date(secondValue);

  return (
    firstDate.getFullYear() === secondDate.getFullYear() &&
    firstDate.getMonth() === secondDate.getMonth() &&
    firstDate.getDate() === secondDate.getDate()
  );
};

const getTodayActivityFromStorage = () => {
  try {
    const rawValue = window.sessionStorage.getItem(ACTIVITY_STORAGE_KEY);

    if (!rawValue) {
      return [];
    }

    const parsedItems = JSON.parse(rawValue);

    if (!Array.isArray(parsedItems)) {
      return [];
    }

    const now = new Date();

    return parsedItems.filter((item) => isSameCalendarDay(item.transactionDate, now)).slice(0, 8);
  } catch {
    return [];
  }
};

function EmployeeTransactionsPage() {
  const [tokenInput, setTokenInput] = useState('');
  const [verificationState, setVerificationState] = useState({
    isLoading: false,
    errorMessage: '',
    successMessage: '',
    details: null,
    disbursement: null,
    isDisbursing: false,
  });
  const [depositForm, setDepositForm] = useState(INITIAL_DEPOSIT_FORM);
  const [depositState, setDepositState] = useState({
    isSubmitting: false,
    errorMessage: '',
    successMessage: '',
    transaction: null,
  });
  const [depositErrors, setDepositErrors] = useState({});
  const [depositTouched, setDepositTouched] = useState({});
  const [activityLog, setActivityLog] = useState(getTodayActivityFromStorage);

  const canDisburse = useMemo(
    () => isWithdrawalTokenDisbursable(verificationState.details),
    [verificationState.details]
  );

  useEffect(() => {
    window.sessionStorage.setItem(ACTIVITY_STORAGE_KEY, JSON.stringify(activityLog));
  }, [activityLog]);

  const appendActivity = (transaction, label) => {
    setActivityLog((current) => {
      const nextEntry = {
        ...transaction,
        activityLabel: label,
      };
      const todayEntries = current.filter((item) =>
        isSameCalendarDay(item.transactionDate, nextEntry.transactionDate || new Date())
      );

      return [nextEntry, ...todayEntries].slice(0, 8);
    });
  };

  const handleVerifyToken = async (event) => {
    event.preventDefault();

    const normalizedToken = tokenInput.trim().toUpperCase();

    if (!normalizedToken) {
      setVerificationState((current) => ({
        ...current,
        errorMessage: 'Enter a withdrawal token to verify.',
        successMessage: '',
        details: null,
        disbursement: null,
      }));
      return;
    }

    setVerificationState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
      successMessage: '',
      disbursement: null,
    }));

    try {
      const response = await employeeTransactionService.verifyWithdrawalToken(normalizedToken);

      setVerificationState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: '',
        successMessage: 'Withdrawal request verified successfully.',
        details: response,
        disbursement: null,
      }));
      setTokenInput(normalizedToken);
    } catch (error) {
      setVerificationState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: error.message || 'Unable to verify withdrawal token.',
        successMessage: '',
        details: null,
        disbursement: null,
      }));
    }
  };

  const handleDisburseWithdrawal = async () => {
    if (!verificationState.details?.token || !canDisburse) {
      return;
    }

    setVerificationState((current) => ({
      ...current,
      isDisbursing: true,
      errorMessage: '',
      successMessage: '',
    }));

    try {
      const response = await employeeTransactionService.disburseWithdrawal(
        verificationState.details.token
      );

      appendActivity(response, 'Withdrawal disbursed');
      setVerificationState((current) => ({
        ...current,
        isDisbursing: false,
        errorMessage: '',
        successMessage: 'Cash disbursement completed successfully.',
        disbursement: response,
        details: current.details
          ? {
              ...current.details,
              status: response.status || 'Completed',
            }
          : current.details,
      }));
    } catch (error) {
      setVerificationState((current) => ({
        ...current,
        isDisbursing: false,
        errorMessage: error.message || 'Unable to disburse withdrawal amount.',
        successMessage: '',
      }));
    }
  };

  const handleDepositFieldChange = (field, value) => {
    const nextDepositForm = {
      ...depositForm,
      [field]: value,
    };

    setDepositForm(nextDepositForm);
    setDepositErrors(validateDepositRequestForm(nextDepositForm));

    setDepositState((current) => ({
      ...current,
      errorMessage: '',
      successMessage: '',
    }));
  };

  const handleDepositFieldBlur = (field) => {
    setDepositTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setDepositErrors(validateDepositRequestForm(depositForm));
  };

  const handleDepositSubmit = async (event) => {
    event.preventDefault();

    const payload = {
      accountNumber: depositForm.accountNumber.trim().toUpperCase(),
      amount: Number(depositForm.amount),
      remarks: depositForm.remarks.trim(),
    };

    const validationErrors = validateDepositRequestForm(depositForm);

    if (Object.keys(validationErrors).length) {
      setDepositTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setDepositErrors(validationErrors);
      setDepositState((current) => ({
        ...current,
        errorMessage: Object.values(validationErrors).find(Boolean) || '',
        successMessage: '',
      }));
      return;
    }

    setDepositState((current) => ({
      ...current,
      isSubmitting: true,
      errorMessage: '',
      successMessage: '',
    }));

    try {
      const response = await employeeTransactionService.depositMoney(payload);

      appendActivity(response, 'Cash deposit posted');
      setDepositState({
        isSubmitting: false,
        errorMessage: '',
        successMessage: 'Deposit posted successfully.',
        transaction: response,
      });
      setDepositForm(INITIAL_DEPOSIT_FORM);
      setDepositErrors({});
      setDepositTouched({});
    } catch (error) {
      setDepositState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: error.message || 'Unable to post deposit.',
        successMessage: '',
      }));
    }
  };

  const visibleDepositErrors = Object.fromEntries(
    Object.entries(depositErrors).map(([field, value]) => [field, depositTouched[field] ? value : ''])
  );

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <h1 className="fw-bold mb-2 text-dark">Transactions</h1>
          <p className="mb-0 text-secondary fs-5">
            Verify withdrawal tokens, disburse approved cash withdrawals, and deposit funds into customer accounts.
          </p>
        </section>

        <section className="row g-4 align-items-stretch">
          <div className="col-12 col-xl-7">
            <article className="card border-0 shadow-sm rounded-4 h-100">
              <div className="card-body p-4">
                <div className="d-flex align-items-start justify-content-between gap-3 mb-4">
                  <div>
                    <h2 className="h4 fw-bold text-dark mb-1">Withdrawal Token Desk</h2>
                    <p className="mb-0 text-secondary">
                      Verify a customer token first, then release cash only when the request is valid and pending.
                    </p>
                  </div>
                  <div
                    className="rounded-4 bg-info bg-opacity-10 text-info d-inline-flex align-items-center justify-content-center"
                    style={{ width: '52px', height: '52px' }}
                  >
                    <i className="bi bi-shield-check fs-3" />
                  </div>
                </div>

                <form onSubmit={handleVerifyToken} className="row g-3 mb-4">
                  <div className="col-12 col-lg-8">
                    <label className="form-label text-secondary">Withdrawal Token</label>
                    <input
                      type="text"
                      className="form-control form-control-lg rounded-4"
                      value={tokenInput}
                      onChange={(event) => setTokenInput(event.target.value.toUpperCase())}
                      placeholder="Enter token like WD56750"
                    />
                  </div>
                  <div className="col-12 col-lg-4 d-flex align-items-end">
                    <button
                      type="submit"
                      className="btn btn-info text-white w-100 rounded-4 py-3 fw-semibold"
                      disabled={verificationState.isLoading}
                    >
                      <i
                        className={`bi ${
                          verificationState.isLoading ? 'bi-arrow-repeat' : 'bi-search'
                        } me-2`}
                      />
                      {verificationState.isLoading ? 'Verifying...' : 'Verify Token'}
                    </button>
                  </div>
                </form>

                {verificationState.successMessage ? (
                  <div className="alert alert-success rounded-4 border-0">
                    {verificationState.successMessage}
                  </div>
                ) : null}

                {verificationState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0">
                    {verificationState.errorMessage}
                  </div>
                ) : null}

                {verificationState.details ? (
                  <div className="rounded-4 border bg-body-tertiary p-4">
                    <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
                      <div>
                        <div className="small text-secondary mb-1">Verified Withdrawal Request</div>
                        <div className="h5 fw-bold text-dark mb-0">
                          Token {verificationState.details.token}
                        </div>
                      </div>
                      <span
                        className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(
                          verificationState.details.status
                        )}`}
                      >
                        {verificationState.details.status}
                      </span>
                    </div>

                    <div className="row g-3 mb-4">
                      <div className="col-12 col-md-6">
                        <div className="border rounded-4 bg-white p-3 h-100">
                          <div className="small text-secondary mb-1">Account Number</div>
                          <div className="fw-semibold text-dark">
                            {verificationState.details.accountNumber}
                          </div>
                        </div>
                      </div>
                      <div className="col-12 col-md-6">
                        <div className="border rounded-4 bg-white p-3 h-100">
                          <div className="small text-secondary mb-1">Requested Amount</div>
                          <div className="fw-semibold text-dark">
                            {formatCurrency(verificationState.details.amount)}
                          </div>
                        </div>
                      </div>
                      <div className="col-12 col-md-6">
                        <div className="border rounded-4 bg-white p-3 h-100">
                          <div className="small text-secondary mb-1">Requested At</div>
                          <div className="fw-semibold text-dark">
                            {formatDateTime(verificationState.details.requestedAt)}
                          </div>
                        </div>
                      </div>
                      <div className="col-12 col-md-6">
                        <div className="border rounded-4 bg-white p-3 h-100">
                          <div className="small text-secondary mb-1">Expires At</div>
                          <div className="fw-semibold text-dark">
                            {formatDateTime(verificationState.details.expiresAt)}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
                      <div className="text-secondary">
                        Release cash only if the request is still pending and the token is not expired.
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary rounded-4 px-4 py-3 fw-semibold"
                        onClick={handleDisburseWithdrawal}
                        disabled={!canDisburse || verificationState.isDisbursing}
                      >
                        <i
                          className={`bi ${
                            verificationState.isDisbursing ? 'bi-arrow-repeat' : 'bi-cash-coin'
                          } me-2`}
                        />
                        {verificationState.isDisbursing ? 'Disbursing...' : 'Disburse Cash'}
                      </button>
                    </div>
                  </div>
                ) : null}

                {verificationState.disbursement ? (
                  <div className="mt-4 rounded-4 border border-success border-opacity-25 bg-success bg-opacity-10 p-4">
                    <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                      <div>
                        <div className="small text-success fw-semibold text-uppercase">
                          Disbursement Receipt
                        </div>
                        <div className="h5 fw-bold text-dark mb-0">
                          {verificationState.disbursement.transactionType}
                        </div>
                      </div>
                      <div className="fw-bold text-dark fs-4">
                        {formatCurrency(verificationState.disbursement.amount)}
                      </div>
                    </div>
                    <div className="row g-3">
                      <div className="col-12 col-md-6">
                        <div className="small text-secondary mb-1">Account</div>
                        <div className="fw-semibold text-dark">
                          {verificationState.disbursement.fromAccountNumber || 'N/A'}
                        </div>
                      </div>
                      <div className="col-12 col-md-6">
                        <div className="small text-secondary mb-1">Reference Number</div>
                        <div className="fw-semibold text-dark">
                          {getTransactionDisplayId(verificationState.disbursement) || 'N/A'}
                        </div>
                      </div>
                      <div className="col-12 col-md-6">
                        <div className="small text-secondary mb-1">Reference Token</div>
                        <div className="fw-semibold text-dark">
                          {verificationState.disbursement.referenceToken || 'N/A'}
                        </div>
                      </div>
                      <div className="col-12 col-md-6">
                        <div className="small text-secondary mb-1">Status</div>
                        <div className="fw-semibold text-dark">
                          {verificationState.disbursement.status}
                        </div>
                      </div>
                      <div className="col-12 col-md-6">
                        <div className="small text-secondary mb-1">Transaction Date</div>
                        <div className="fw-semibold text-dark">
                          {formatDateTime(verificationState.disbursement.transactionDate)}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </article>
          </div>

          <div className="col-12 col-xl-5">
            <article className="card border-0 shadow-sm rounded-4 h-100">
              <div className="card-body p-4">
                <div className="d-flex align-items-start justify-content-between gap-3 mb-4">
                  <div>
                    <h2 className="h4 fw-bold text-dark mb-1">Customer Deposit Desk</h2>
                    <p className="mb-0 text-secondary">
                      Accept a branch deposit and post it directly into the selected customer account.
                    </p>
                  </div>
                  <div
                    className="rounded-4 bg-success bg-opacity-10 text-success d-inline-flex align-items-center justify-content-center"
                    style={{ width: '52px', height: '52px' }}
                  >
                    <i className="bi bi-piggy-bank fs-3" />
                  </div>
                </div>

                <form onSubmit={handleDepositSubmit} className="d-grid gap-3">
                  <div>
                    <label className="form-label text-secondary">Account Number</label>
                    <input
                      type="text"
                      className={`form-control form-control-lg rounded-4 ${
                        visibleDepositErrors.accountNumber ? 'is-invalid' : ''
                      }`}
                      value={depositForm.accountNumber}
                      onChange={(event) =>
                        handleDepositFieldChange('accountNumber', event.target.value.toUpperCase())
                      }
                      onBlur={() => handleDepositFieldBlur('accountNumber')}
                      placeholder="Enter account number"
                    />
                    {visibleDepositErrors.accountNumber ? (
                      <div className="invalid-feedback d-block">{visibleDepositErrors.accountNumber}</div>
                    ) : null}
                  </div>

                  <div>
                    <label className="form-label text-secondary">Amount</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={`form-control form-control-lg rounded-4 ${
                        visibleDepositErrors.amount ? 'is-invalid' : ''
                      }`}
                      value={depositForm.amount}
                      onChange={(event) => handleDepositFieldChange('amount', event.target.value)}
                      onBlur={() => handleDepositFieldBlur('amount')}
                      placeholder="Enter deposit amount"
                    />
                    {visibleDepositErrors.amount ? (
                      <div className="invalid-feedback d-block">{visibleDepositErrors.amount}</div>
                    ) : null}
                  </div>

                  <div>
                    <label className="form-label text-secondary">Remarks</label>
                    <textarea
                      className={`form-control rounded-4 ${
                        visibleDepositErrors.remarks ? 'is-invalid' : ''
                      }`}
                      rows="4"
                      value={depositForm.remarks}
                      onChange={(event) => handleDepositFieldChange('remarks', event.target.value)}
                      onBlur={() => handleDepositFieldBlur('remarks')}
                      placeholder="Enter branch remarks for the deposit"
                    />
                    {visibleDepositErrors.remarks ? (
                      <div className="invalid-feedback d-block">{visibleDepositErrors.remarks}</div>
                    ) : null}
                  </div>

                  <button
                    type="submit"
                    className="btn btn-success rounded-4 py-3 fw-semibold"
                    disabled={depositState.isSubmitting}
                  >
                    <i
                      className={`bi ${
                        depositState.isSubmitting ? 'bi-arrow-repeat' : 'bi-plus-circle'
                      } me-2`}
                    />
                    {depositState.isSubmitting ? 'Posting Deposit...' : 'Deposit Money'}
                  </button>
                </form>

                {depositState.successMessage ? (
                  <div className="alert alert-success rounded-4 border-0 mt-4">
                    {depositState.successMessage}
                  </div>
                ) : null}

                {depositState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0 mt-4">
                    {depositState.errorMessage}
                  </div>
                ) : null}

                {depositState.transaction ? (
                  <div className="mt-4 rounded-4 border bg-body-tertiary p-4">
                    <div className="small text-secondary mb-1">Latest Deposit Receipt</div>
                    <div className="h5 fw-bold text-dark mb-3">
                      {formatCurrency(depositState.transaction.amount)}
                    </div>
                    <div className="row g-3">
                      <div className="col-12 col-md-6">
                        <div className="small text-secondary mb-1">Account</div>
                        <div className="fw-semibold text-dark">
                          {depositState.transaction.fromAccountNumber || 'N/A'}
                        </div>
                      </div>
                      <div className="col-12 col-md-6">
                        <div className="small text-secondary mb-1">Status</div>
                        <div className="fw-semibold text-dark">
                          {depositState.transaction.status}
                        </div>
                      </div>
                      <div className="col-12">
                        <div className="small text-secondary mb-1">Remarks</div>
                        <div className="fw-semibold text-dark">
                          {depositState.transaction.remarks || 'No remarks'}
                        </div>
                      </div>
                      <div className="col-12">
                        <div className="small text-secondary mb-1">Reference Number</div>
                        <div className="fw-semibold text-dark">
                          {getTransactionDisplayId(depositState.transaction) || 'N/A'}
                        </div>
                      </div>
                      <div className="col-12">
                        <div className="small text-secondary mb-1">Posted At</div>
                        <div className="fw-semibold text-dark">
                          {formatDateTime(depositState.transaction.transactionDate)}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </article>
          </div>
        </section>

        <section className="card border-0 shadow-sm rounded-4">
          <div className="card-body p-4">
            <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
              <div>
                <h2 className="h4 fw-bold text-dark mb-1">Recent Desk Activity</h2>
                <p className="mb-0 text-secondary">
                  Today&apos;s withdrawal disbursements and deposits processed from this transaction desk.
                </p>
              </div>
              <span className="badge text-bg-light rounded-pill px-3 py-2">
                {activityLog.length} entries
              </span>
            </div>

            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="py-3 fw-medium text-secondary">Activity</th>
                    <th className="py-3 fw-medium text-secondary">Account</th>
                    <th className="py-3 fw-medium text-secondary text-end">Amount</th>
                    <th className="py-3 fw-medium text-secondary">Status</th>
                    <th className="py-3 fw-medium text-secondary">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {activityLog.length ? (
                    activityLog.map((transaction) => (
                      <tr key={`${transaction.transactionId}-${transaction.activityLabel}`}>
                        <td className="py-3">
                          <div className="fw-semibold text-dark">{transaction.activityLabel}</div>
                          <div className="small text-secondary">
                            {transaction.transactionType}
                            {getTransactionDisplayId(transaction)
                              ? ` | ${getTransactionDisplayId(transaction)}`
                              : ''}
                            {transaction.referenceToken ? ` | ${transaction.referenceToken}` : ''}
                          </div>
                        </td>
                        <td className="py-3 text-dark">
                          {transaction.fromAccountNumber || 'N/A'}
                        </td>
                        <td className="py-3 text-end fw-semibold text-dark">
                          {formatCurrency(transaction.amount)}
                        </td>
                        <td className="py-3">
                          <span
                            className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(
                              transaction.status
                            )}`}
                          >
                            {transaction.status}
                          </span>
                        </td>
                        <td className="py-3 text-dark">
                          {formatDateTime(transaction.transactionDate)}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan="5" className="py-5 text-center text-secondary">
                        No desk activity recorded for today yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>
    </AppShellLayout>
  );
}

export default EmployeeTransactionsPage;
