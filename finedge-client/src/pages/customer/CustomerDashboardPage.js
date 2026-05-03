import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

import PasswordField from 'components/common/PasswordField';
import { APP_ROUTES } from 'constants/routes';
import { useAuth } from 'hooks/useAuth';
import AppShellLayout from 'layouts/AppShellLayout';
import { customerAccountService } from 'services/customerAccountService';
import { customerBeneficiaryService } from 'services/customerBeneficiaryService';
import { customerLoanService } from 'services/customerLoanService';
import { customerTransactionService } from 'services/customerTransactionService';
import { profileService } from 'services/profileService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import { formatCurrency, formatNumber } from 'utils/formatters';
import { validateBeneficiaryTransferForm } from 'utils/formValidation';
import { getLoanDisplayId, getTransactionDisplayId } from 'utils/referenceIds';
import {
  formatTransactionTypeLabel,
  getTransactionDirection,
  getTransactionFlowEntries,
} from 'utils/transactionDisplay';

const INITIAL_QUICK_TRANSFER_FORM = {
  fromAccountId: '',
  beneficiaryId: '',
  amount: '',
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

const formatShortDate = (value, fallback = 'N/A') => {
  if (!value) {
    return fallback;
  }

  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value));
};

const getStatusBadgeClass = (status = '') => {
  const normalizedStatus = String(status || '').toLowerCase();

  if (normalizedStatus.includes('completed') || normalizedStatus.includes('active') || normalizedStatus.includes('disbursed')) {
    return 'bg-success-subtle text-success-emphasis';
  }

  if (normalizedStatus.includes('pending')) {
    return 'bg-warning-subtle text-warning-emphasis';
  }

  if (normalizedStatus.includes('expired') || normalizedStatus.includes('rejected') || normalizedStatus.includes('inactive')) {
    return 'bg-danger-subtle text-danger-emphasis';
  }

  return 'bg-primary-subtle text-primary-emphasis';
};

const getAccountStatus = (account) => {
  if (account.isCloseRequested) {
    return 'Closure Requested';
  }

  if (account.isActive) {
    return 'Active';
  }

  if (account.closeRequestedDate) {
    return 'Closed';
  }

  return 'Pending Approval';
};

const calculateDaysUntil = (value) => {
  if (!value) {
    return null;
  }

  const today = new Date();
  const targetDate = new Date(value);
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startOfTarget = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
  return Math.round((startOfTarget - startOfToday) / 86400000);
};

const getMaskedBalance = () => 'Rs ******';
const getMaskedAccountNumber = (value, fallback = 'N/A') => {
  const normalizedValue = String(value || '').trim();

  if (!normalizedValue) {
    return fallback;
  }

  return `**** ${normalizedValue.slice(-4)}`;
};

const getTransactionAmountDisplay = (transaction = {}, ownAccountNumbers = new Set()) => {
  const direction = getTransactionDirection(transaction, ownAccountNumbers);

  if (direction === 'credit') {
    return {
      text: `+${formatCurrency(transaction.amount)}`,
      className: 'text-success',
      badgeClass: 'bg-success-subtle text-success-emphasis',
      label: 'Credit',
    };
  }

  if (direction === 'debit') {
    return {
      text: `-${formatCurrency(transaction.amount)}`,
      className: 'text-danger',
      badgeClass: 'bg-danger-subtle text-danger-emphasis',
      label: 'Debit',
    };
  }

  if (direction === 'internal') {
    return {
      text: formatCurrency(transaction.amount),
      className: 'text-primary',
      badgeClass: 'bg-primary-subtle text-primary-emphasis',
      label: 'Internal',
    };
  }

  return {
    text: formatCurrency(transaction.amount),
    className: 'text-dark',
    badgeClass: 'bg-secondary-subtle text-secondary-emphasis',
    label: 'Transaction',
  };
};

const getTransactionRemark = (transaction = {}) => {
  const remark = String(transaction.remarks || '').trim();

  if (!remark) {
    return 'No remarks';
  }

  return remark
    .replace(/^Loan\s*#\d+\s*\(([^)]+)\)\s*[—-]\s*/i, '$1 — ')
    .replace(/^Loan\s*#\d+\s*[—-]\s*/i, '')
    .replace(/Loan\s*#\d+/gi, 'Loan')
    .trim();
};

function CustomerDashboardPage() {
  const { user } = useAuth();
  const [visibleBalanceAccountId, setVisibleBalanceAccountId] = useState(null);
  const [flashMessage, setFlashMessage] = useState({ type: '', text: '' });
  const [quickTransferForm, setQuickTransferForm] = useState(INITIAL_QUICK_TRANSFER_FORM);
  const [quickTransferErrors, setQuickTransferErrors] = useState({});
  const [quickTransferTouched, setQuickTransferTouched] = useState({});
  const [quickTransferState, setQuickTransferState] = useState({
    isSubmitting: false,
    errorMessage: '',
  });
  const [dashboardState, setDashboardState] = useState({
    isLoading: true,
    errorMessage: '',
    profile: null,
    accounts: [],
    transactions: [],
    withdrawals: [],
    loans: [],
    beneficiaries: [],
  });
  const [loanInsightsState, setLoanInsightsState] = useState({
    isLoading: false,
    errorMessage: '',
    summaries: [],
  });

  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      setDashboardState((current) => ({
        ...current,
        isLoading: true,
        errorMessage: '',
      }));

      try {
        const [
          profileResponse,
          accountsResponse,
          transactionsResponse,
          withdrawalsResponse,
          loansResponse,
          beneficiariesResponse,
        ] = await Promise.all([
          profileService.getProfile(),
          customerAccountService.getMyAccounts({ page: 1, pageSize: 100 }),
          customerTransactionService.getTransactionHistory({ page: 1, pageSize: 8 }),
          customerTransactionService.getMyWithdrawalRequests({ page: 1, pageSize: 5 }),
          customerLoanService.getMyLoans({ page: 1, pageSize: 50 }),
          customerBeneficiaryService.getMyBeneficiaries({ page: 1, pageSize: 100 }),
        ]);

        if (!isMounted) {
          return;
        }

        setDashboardState({
          isLoading: false,
          errorMessage: '',
          profile: profileResponse,
          accounts: filterVisibleAccounts(accountsResponse.items || []),
          transactions: transactionsResponse.items || [],
          withdrawals: withdrawalsResponse.items || [],
          loans: loansResponse.items || [],
          beneficiaries: beneficiariesResponse.items || [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setDashboardState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load the customer dashboard.',
        }));
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const disbursedLoans = dashboardState.loans.filter((loan) => loan.status === 'Disbursed');

    if (!disbursedLoans.length) {
      setLoanInsightsState({
        isLoading: false,
        errorMessage: '',
        summaries: [],
      });
      return undefined;
    }

    let isMounted = true;

    const loadLoanInsights = async () => {
      setLoanInsightsState({
        isLoading: true,
        errorMessage: '',
        summaries: [],
      });

      try {
        const summaries = await Promise.all(
          disbursedLoans.map(async (loan) => {
            const summary = await customerLoanService.getLoanSummary(loan.loanId);
            return {
              ...summary,
              loanId: loan.loanId,
              loanRefId: loan.loanRefId || summary.loanRefId,
              loanTypeName: loan.loanTypeName,
            };
          })
        );

        if (!isMounted) {
          return;
        }

        setLoanInsightsState({
          isLoading: false,
          errorMessage: '',
          summaries,
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setLoanInsightsState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load EMI insights.',
          summaries: [],
        });
      }
    };

    loadLoanInsights();

    return () => {
      isMounted = false;
    };
  }, [dashboardState.loans]);

  useEffect(() => {
    if (!flashMessage.text) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFlashMessage({ type: '', text: '' });
    }, 4000);

    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  const refreshDashboardCollections = async () => {
    const [
      accountsResponse,
      transactionsResponse,
      withdrawalsResponse,
      loansResponse,
      beneficiariesResponse,
    ] = await Promise.all([
      customerAccountService.getMyAccounts({ page: 1, pageSize: 100 }),
      customerTransactionService.getTransactionHistory({ page: 1, pageSize: 8 }),
      customerTransactionService.getMyWithdrawalRequests({ page: 1, pageSize: 5 }),
      customerLoanService.getMyLoans({ page: 1, pageSize: 50 }),
      customerBeneficiaryService.getMyBeneficiaries({ page: 1, pageSize: 100 }),
    ]);

    setDashboardState((current) => ({
      ...current,
      accounts: filterVisibleAccounts(accountsResponse.items || []),
      transactions: transactionsResponse.items || [],
      withdrawals: withdrawalsResponse.items || [],
      loans: loansResponse.items || [],
      beneficiaries: beneficiariesResponse.items || [],
    }));
  };

  const fullName = useMemo(() => {
    const profile = dashboardState.profile;

    if (profile?.firstName || profile?.lastName) {
      return `${profile.firstName || ''} ${profile.lastName || ''}`.trim();
    }

    return user?.name || 'Customer';
  }, [dashboardState.profile, user?.name]);

  const activeAccounts = useMemo(
    () =>
      dashboardState.accounts.filter((account) => account.isActive && !account.isCloseRequested),
    [dashboardState.accounts]
  );

  const pendingWithdrawals = useMemo(
    () => dashboardState.withdrawals.filter((request) => request.status === 'Pending'),
    [dashboardState.withdrawals]
  );

  const pendingLoans = useMemo(
    () => dashboardState.loans.filter((loan) => loan.status === 'Pending'),
    [dashboardState.loans]
  );

  const pendingWithdrawalTotal = useMemo(
    () =>
      pendingWithdrawals.reduce((sum, request) => sum + Number(request.amount || 0), 0),
    [pendingWithdrawals]
  );

  const nextWithdrawalExpiry = useMemo(() => {
    const requestsWithExpiry = pendingWithdrawals.filter((request) => request.expiresAt);

    if (!requestsWithExpiry.length) {
      return null;
    }

    return [...requestsWithExpiry].sort(
      (left, right) => new Date(left.expiresAt).getTime() - new Date(right.expiresAt).getTime()
    )[0];
  }, [pendingWithdrawals]);

  const disbursedLoans = useMemo(
    () => dashboardState.loans.filter((loan) => loan.status === 'Disbursed'),
    [dashboardState.loans]
  );

  const visibleAccounts = useMemo(() => activeAccounts.slice(0, 4), [activeAccounts]);
  const ownAccountNumbers = useMemo(
    () => new Set(dashboardState.accounts.map((account) => account.accountNumber).filter(Boolean)),
    [dashboardState.accounts]
  );
  const totalAvailableBalance = useMemo(
    () =>
      activeAccounts.reduce((sum, account) => sum + Number(account.availableBalance || 0), 0),
    [activeAccounts]
  );
  const monthlyTransactionStats = useMemo(() => {
    const today = new Date();

    return dashboardState.transactions.reduce(
      (summary, transaction) => {
        const transactionDate = transaction.transactionDate
          ? new Date(transaction.transactionDate)
          : null;

        if (
          !transactionDate ||
          Number.isNaN(transactionDate.getTime()) ||
          transactionDate.getMonth() !== today.getMonth() ||
          transactionDate.getFullYear() !== today.getFullYear()
        ) {
          return summary;
        }

        const direction = getTransactionDirection(transaction, ownAccountNumbers);
        const amount = Number(transaction.amount || 0);

        if (direction === 'credit') {
          summary.creditsTotal += amount;
          summary.creditsCount += 1;
        } else if (direction === 'debit') {
          summary.debitsTotal += amount;
          summary.debitsCount += 1;
        }

        return summary;
      },
      {
        creditsTotal: 0,
        creditsCount: 0,
        debitsTotal: 0,
        debitsCount: 0,
      }
    );
  }, [dashboardState.transactions, ownAccountNumbers]);
  const selectedQuickTransferAccount = useMemo(
    () =>
      activeAccounts.find(
        (account) => account.accountId === Number(quickTransferForm.fromAccountId)
      ) || null,
    [activeAccounts, quickTransferForm.fromAccountId]
  );
  const selectedQuickTransferBeneficiary = useMemo(
    () =>
      dashboardState.beneficiaries.find(
        (beneficiary) =>
          beneficiary.beneficiaryId === Number(quickTransferForm.beneficiaryId)
      ) || null,
    [dashboardState.beneficiaries, quickTransferForm.beneficiaryId]
  );

  const handleQuickTransferFieldChange = (field, value) => {
    const nextForm = {
      ...quickTransferForm,
      [field]: value,
    };

    setQuickTransferForm(nextForm);
    setQuickTransferErrors(
      validateBeneficiaryTransferForm({
        ...nextForm,
        remarks: 'Dashboard quick transfer',
      })
    );
    setQuickTransferState((current) => ({
      ...current,
      errorMessage: '',
    }));
  };

  const handleQuickTransferFieldBlur = (field) => {
    setQuickTransferTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setQuickTransferErrors(
      validateBeneficiaryTransferForm({
        ...quickTransferForm,
        remarks: 'Dashboard quick transfer',
      })
    );
  };

  const nextEmi = useMemo(() => {
    const summaries = loanInsightsState.summaries
      .filter((summary) => summary.nextEMI)
      .map((summary) => ({
        ...summary,
        daysUntilDue: calculateDaysUntil(summary.nextEMI?.dueDate),
      }))
      .sort((left, right) => {
        const leftDays = left.daysUntilDue ?? Number.MAX_SAFE_INTEGER;
        const rightDays = right.daysUntilDue ?? Number.MAX_SAFE_INTEGER;
        return leftDays - rightDays;
      });

    return summaries[0] || null;
  }, [loanInsightsState.summaries]);
  const nextEmiDisplayId = getLoanDisplayId(nextEmi || {});
  const overviewCards = [
    {
      label: 'Disbursed Loans',
      value: formatNumber(disbursedLoans.length),
      note: 'Loans currently servicing EMI schedules',
    },
    {
      label: 'Pending Loan Requests',
      value: formatNumber(pendingLoans.length),
      note: 'Applications waiting for bank review',
    },
    {
      label: 'Saved Beneficiaries',
      value: formatNumber(dashboardState.beneficiaries.length),
      note: 'Beneficiaries ready for quick transfer',
    },
  ];

  const quickActions = [
    {
      label: 'Transfer Money',
      description: 'Move funds between your accounts or to another bank.',
      icon: 'bi-arrow-left-right',
      path: APP_ROUTES.CUSTOMER_TRANSACTIONS,
      buttonClass: 'btn-primary',
    },
    {
      label: 'Add Beneficiary',
      description: 'Save a beneficiary before making a transfer.',
      icon: 'bi-person-plus',
      path: APP_ROUTES.CUSTOMER_BENEFICIARIES,
      buttonClass: 'btn-outline-primary',
    },
    {
      label: 'Apply Loan',
      description: 'Check products and submit a fresh loan request.',
      icon: 'bi-bank',
      path: APP_ROUTES.CUSTOMER_LOANS,
      buttonClass: 'btn-outline-primary',
    },
    {
      label: 'Get Statement',
      description: 'Download or email your latest statement instantly.',
      icon: 'bi-file-earmark-text',
      path: APP_ROUTES.CUSTOMER_REPORTS,
      buttonClass: 'btn-outline-primary',
    },
  ];

  const handleQuickTransfer = async (event) => {
    event.preventDefault();

    const payload = {
      fromAccountId: Number(quickTransferForm.fromAccountId),
      beneficiaryId: Number(quickTransferForm.beneficiaryId),
      amount: Number(quickTransferForm.amount),
      remarks: 'Dashboard quick transfer',
      password: quickTransferForm.password,
    };

    const validationErrors = validateBeneficiaryTransferForm({
      ...quickTransferForm,
      remarks: 'Dashboard quick transfer',
    });

    if (Object.keys(validationErrors).length) {
      setQuickTransferTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setQuickTransferErrors(validationErrors);
      setQuickTransferState({
        isSubmitting: false,
        errorMessage: Object.values(validationErrors).find(Boolean) || '',
      });
      return;
    }

    setQuickTransferState({
      isSubmitting: true,
      errorMessage: '',
    });

    try {
      const response = await customerTransactionService.beneficiaryTransfer(payload);
      const transferReference = getTransactionDisplayId(response);

      setQuickTransferForm(INITIAL_QUICK_TRANSFER_FORM);
      setQuickTransferErrors({});
      setQuickTransferTouched({});
      setQuickTransferState({
        isSubmitting: false,
        errorMessage: '',
      });
      setFlashMessage({
        type: 'success',
        text: transferReference
          ? `Transfer completed successfully. Reference: ${transferReference}.`
          : 'Transfer completed successfully.',
      });

      await refreshDashboardCollections();
    } catch (error) {
      setQuickTransferState({
        isSubmitting: false,
        errorMessage: error.message || 'Unable to complete the transfer right now.',
      });
    }
  };

  const visibleQuickTransferErrors = Object.fromEntries(
    Object.entries(quickTransferErrors).map(([field, value]) => [field, quickTransferTouched[field] ? value : ''])
  );

  const metricCards = [
    {
      label: 'Total Available Balance',
      value: formatCurrency(totalAvailableBalance),
      note: `${formatNumber(activeAccounts.length)} active accounts ready for use`,
      className: 'bg-white border shadow-sm',
      valueClassName: 'text-dark',
      noteClassName: 'text-secondary',
      iconClassName: 'bi-bank text-primary',
    },
    {
      label: 'Credits This Month',
      value: formatCurrency(monthlyTransactionStats.creditsTotal),
      note: `${formatNumber(monthlyTransactionStats.creditsCount)} credit transactions in current feed`,
      className: 'bg-success bg-gradient text-white border-0 shadow-sm',
      valueClassName: 'text-white',
      noteClassName: 'text-white-50',
      iconClassName: 'bi-graph-up-arrow text-white',
    },
    {
      label: 'Spending This Month',
      value: formatCurrency(monthlyTransactionStats.debitsTotal),
      note: `${formatNumber(monthlyTransactionStats.debitsCount)} debit transactions in current feed`,
      className: 'bg-danger bg-gradient text-white border-0 shadow-sm',
      valueClassName: 'text-white',
      noteClassName: 'text-white-50',
      iconClassName: 'bi-graph-down-arrow text-white',
    },
  ];

  const dashboardHeaderSection = (
    <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
      <div className="d-flex flex-column flex-xl-row align-items-xl-center justify-content-between gap-4">
        <div>
          <div className="small text-uppercase fw-semibold text-primary mb-2">
            Customer Dashboard
          </div>
          <h1 className="fw-bold text-dark mb-2">Welcome back, {fullName}!</h1>
          <p className="mb-0 text-secondary fs-5">
            Keep track of balances, recent money movement, saved beneficiaries, active loans, and instant banking actions from one place.
          </p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <Link
            to={APP_ROUTES.CUSTOMER_TRANSACTIONS}
            className="btn btn-primary rounded-pill px-4 py-2 fw-semibold"
          >
            Payments
          </Link>
          <Link
            to={APP_ROUTES.CUSTOMER_REPORTS}
            className="btn btn-outline-secondary rounded-pill px-4 py-2 fw-semibold"
          >
            Statements
          </Link>
        </div>
      </div>
      <div className="small text-secondary pt-3">
        Last login: {formatDateTime(dashboardState.profile?.lastLoginAt, 'First login')}
      </div>
    </section>
  );

  const metricsSection = (
    <section className="row g-4">
      {metricCards.map((item) => (
        <div className="col-12 col-md-6 col-xl-4" key={item.label}>
          <div className={`rounded-4 p-4 h-100 ${item.className}`}>
            <div className="d-flex align-items-start justify-content-between gap-3 mb-4">
              <div className={`small fw-semibold ${item.noteClassName}`}>{item.label}</div>
              <i className={`bi ${item.iconClassName} fs-3`} />
            </div>
            <div className={`display-5 fw-bold mb-2 ${item.valueClassName}`}>{item.value}</div>
            <div className={item.noteClassName}>{item.note}</div>
          </div>
        </div>
      ))}
    </section>
  );

  const recentActivitySection = (
    <section className="row g-4 align-items-start">
      <div className="col-12 col-xl-8">
        <article className="bg-white rounded-4 shadow-sm border h-100">
          <div className="p-4">
            <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
              <div>
                <h2 className="h4 fw-bold text-dark mb-1">Recent Transactions</h2>
                <p className="mb-0 text-secondary">
                  Latest payments, transfers, loan repayments, and deposits from your current activity feed.
                </p>
              </div>
              <Link
                to={APP_ROUTES.CUSTOMER_REPORTS}
                className="btn btn-outline-primary rounded-pill px-4"
              >
                View Full Statement
              </Link>
            </div>

            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="py-3 fw-medium text-secondary">Date</th>
                    <th className="py-3 fw-medium text-secondary">Description</th>
                    <th className="py-3 fw-medium text-secondary">Type</th>
                    <th className="py-3 fw-medium text-secondary text-end">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {dashboardState.transactions.length ? (
                    dashboardState.transactions.map((transaction) => {
                      const amountDisplay = getTransactionAmountDisplay(
                        transaction,
                        ownAccountNumbers
                      );

                      return (
                        <tr key={transaction.transactionId}>
                          <td className="py-3 text-dark">
                            <div className="fw-semibold">{formatShortDate(transaction.transactionDate)}</div>
                            <div className="small text-secondary">
                              {formatDateTime(transaction.transactionDate)}
                            </div>
                          </td>
                          <td className="py-3 text-dark">
                            <div className="fw-semibold">
                              {getTransactionRemark(transaction)}
                            </div>
                            <div className="small text-secondary">
                              {formatTransactionTypeLabel(transaction.transactionType)}
                            </div>
                            {getTransactionDisplayId(transaction) ? (
                              <div className="small text-secondary">
                                {getTransactionDisplayId(transaction)}
                              </div>
                            ) : null}
                          </td>
                          <td className="py-3">
                            <div className="d-grid gap-2">
                              <span
                                className={`badge rounded-pill px-3 py-2 ${amountDisplay.badgeClass}`}
                              >
                                {amountDisplay.label}
                              </span>
                              {getTransactionFlowEntries(transaction).map((entry) => (
                                <div
                                  key={`${transaction.transactionId}-${entry.label}`}
                                  className="small text-secondary"
                                >
                                  <span className="fw-semibold text-dark">{entry.label}:</span>{' '}
                                  {entry.value}
                                </div>
                              ))}
                            </div>
                          </td>
                          <td className={`py-3 text-end fw-bold ${amountDisplay.className}`}>
                            {amountDisplay.text}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="4" className="py-5 text-center text-secondary">
                        No recent transactions available yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </article>
      </div>

      <div className="col-12 col-xl-4">
        <div className="d-grid gap-4">
          <article className="bg-white rounded-4 shadow-sm border">
            <div className="p-4">
              <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
                <div>
                  <h2 className="h4 fw-bold text-dark mb-1">Quick Transfer</h2>
                  <p className="mb-0 text-secondary">
                    Send money to a saved beneficiary right from the dashboard.
                  </p>
                </div>
                <Link to={APP_ROUTES.CUSTOMER_BENEFICIARIES} className="small fw-semibold text-primary">
                  Manage
                </Link>
              </div>

              {quickTransferState.errorMessage ? (
                <div className="alert alert-danger rounded-4 border-0 py-2">
                  {quickTransferState.errorMessage}
                </div>
              ) : null}

              <form className="d-grid gap-3" onSubmit={handleQuickTransfer}>
                <select
                  className={`form-select form-select-lg ${
                    visibleQuickTransferErrors.fromAccountId ? 'is-invalid' : ''
                  }`}
                  value={quickTransferForm.fromAccountId}
                  onChange={(event) => handleQuickTransferFieldChange('fromAccountId', event.target.value)}
                  onBlur={() => handleQuickTransferFieldBlur('fromAccountId')}
                  disabled={!activeAccounts.length}
                >
                  <option value="">Select source account</option>
                  {activeAccounts.map((account) => (
                    <option value={account.accountId} key={account.accountId}>
                      {account.accountType} | {getMaskedAccountNumber(account.accountNumber)}
                    </option>
                  ))}
                </select>
                {visibleQuickTransferErrors.fromAccountId ? (
                  <div className="invalid-feedback d-block">{visibleQuickTransferErrors.fromAccountId}</div>
                ) : null}

                {selectedQuickTransferAccount ? (
                  <div className="form-text">
                    Sending from {selectedQuickTransferAccount.accountType} account with available balance{' '}
                    {formatCurrency(selectedQuickTransferAccount.availableBalance)}.
                  </div>
                ) : null}

                <select
                  className={`form-select form-select-lg ${
                    visibleQuickTransferErrors.beneficiaryId ? 'is-invalid' : ''
                  }`}
                  value={quickTransferForm.beneficiaryId}
                  onChange={(event) => handleQuickTransferFieldChange('beneficiaryId', event.target.value)}
                  onBlur={() => handleQuickTransferFieldBlur('beneficiaryId')}
                  disabled={!dashboardState.beneficiaries.length}
                >
                  <option value="">Select beneficiary</option>
                  {dashboardState.beneficiaries.map((beneficiary) => (
                    <option value={beneficiary.beneficiaryId} key={beneficiary.beneficiaryId}>
                      {beneficiary.beneficiaryName} | {getMaskedAccountNumber(beneficiary.accountNumber)}
                    </option>
                  ))}
                </select>
                {visibleQuickTransferErrors.beneficiaryId ? (
                  <div className="invalid-feedback d-block">{visibleQuickTransferErrors.beneficiaryId}</div>
                ) : null}

                <div className="input-group input-group-lg">
                  <span className="input-group-text bg-white">Rs</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={`form-control ${visibleQuickTransferErrors.amount ? 'is-invalid' : ''}`}
                    value={quickTransferForm.amount}
                    onChange={(event) => handleQuickTransferFieldChange('amount', event.target.value)}
                    onBlur={() => handleQuickTransferFieldBlur('amount')}
                    placeholder="Enter amount"
                  />
                </div>
                {visibleQuickTransferErrors.amount ? (
                  <div className="invalid-feedback d-block">{visibleQuickTransferErrors.amount}</div>
                ) : null}

                <PasswordField
                  className={`form-control form-control-lg ${
                    visibleQuickTransferErrors.password ? 'is-invalid' : ''
                  }`}
                  value={quickTransferForm.password}
                  onChange={(event) => handleQuickTransferFieldChange('password', event.target.value)}
                  onBlur={() => handleQuickTransferFieldBlur('password')}
                  placeholder="Enter password"
                  autoComplete="current-password"
                />
                {visibleQuickTransferErrors.password ? (
                  <div className="invalid-feedback d-block">{visibleQuickTransferErrors.password}</div>
                ) : null}

                {selectedQuickTransferBeneficiary ? (
                  <div className="small text-secondary">
                    Sending to {selectedQuickTransferBeneficiary.beneficiaryName} at{' '}
                    {selectedQuickTransferBeneficiary.bankName}, {selectedQuickTransferBeneficiary.branchName}{' '}
                    ({selectedQuickTransferBeneficiary.ifscCode}).
                  </div>
                ) : null}

                {!dashboardState.beneficiaries.length ? (
                  <div className="alert alert-warning rounded-4 border-0 mb-0">
                    Add a beneficiary before using quick transfer.
                  </div>
                ) : null}

                {!activeAccounts.length ? (
                  <div className="alert alert-warning rounded-4 border-0 mb-0">
                    You need at least one active account before sending money.
                  </div>
                ) : null}

                <button
                  type="submit"
                  className="btn btn-primary btn-lg rounded-pill fw-semibold"
                  disabled={
                    quickTransferState.isSubmitting ||
                    !dashboardState.beneficiaries.length ||
                    !activeAccounts.length
                  }
                >
                  {quickTransferState.isSubmitting ? 'Sending...' : 'Send Instantly'}
                </button>
              </form>
            </div>
          </article>

          <article className="bg-primary bg-gradient text-white rounded-4 shadow-sm border-0">
            <div className="p-4">
              <div className="small text-uppercase fw-semibold text-white-50 mb-2">
                Next EMI Due
              </div>
              <div className="display-5 fw-bold mb-2">
                {nextEmi ? formatCurrency(nextEmi.nextEMI.amount) : 'No dues'}
              </div>
              <div className="text-white-50 mb-3">
                {nextEmi
                  ? `Due Date: ${formatShortDate(nextEmi.nextEMI.dueDate)}`
                  : 'You are all caught up on current EMI dues.'}
              </div>
              {nextEmi ? (
                <div className="small text-white-50 mb-3">
                  {nextEmi.loanTypeName || 'Loan'}
                  {nextEmiDisplayId ? ` | ${nextEmiDisplayId}` : ''}
                </div>
              ) : null}
              <Link
                to={APP_ROUTES.CUSTOMER_LOANS}
                className="btn btn-light rounded-pill px-4 fw-semibold"
              >
                View Loans
              </Link>
            </div>
          </article>

          <article className="bg-white rounded-4 shadow-sm border">
            <div className="p-4">
              <div className="small text-uppercase fw-semibold text-secondary mb-3">
                Banking Snapshot
              </div>
              <div className="row g-3">
                {overviewCards.map((item) => (
                  <div className="col-12" key={item.label}>
                    <div className="rounded-4 border bg-body-tertiary p-3">
                      <div className="small text-secondary mb-1">{item.label}</div>
                      <div className="fw-bold text-dark fs-4">{item.value}</div>
                      <div className="small text-secondary">{item.note}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );

  const accountsSection = (
    <section className="bg-white rounded-4 shadow-sm border p-4">
      <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
        <div>
          <h2 className="h4 fw-bold text-dark mb-1">My Accounts</h2>
          <p className="mb-0 text-secondary">
            Current account balances, blocked amount, branch, and account status from your live account feed.
          </p>
        </div>
        <Link to={APP_ROUTES.CUSTOMER_ACCOUNTS} className="btn btn-outline-primary rounded-pill px-4">
          View Accounts
        </Link>
      </div>

      <div className="row g-4">
        {visibleAccounts.length ? (
          visibleAccounts.map((account) => {
            const isVisible = visibleBalanceAccountId === account.accountId;

            return (
              <div className="col-12 col-xl-6" key={account.accountId}>
                <div className="rounded-4 border shadow-sm p-4 h-100">
                  <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
                    <div>
                      <div className="small text-uppercase fw-semibold text-secondary mb-2">
                        {account.accountType} Account
                      </div>
                      <div className="h4 fw-bold text-dark mb-1">
                        {getMaskedAccountNumber(account.accountNumber)}
                      </div>
                      <div className="small text-secondary">
                        {account.branchName || 'N/A'} {account.ifscCode ? `| ${account.ifscCode}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm rounded-circle"
                      onClick={() =>
                        setVisibleBalanceAccountId((current) =>
                          current === account.accountId ? null : account.accountId
                        )
                      }
                      aria-label={isVisible ? 'Hide balance' : 'Show balance'}
                    >
                      <i className={`bi ${isVisible ? 'bi-eye-slash' : 'bi-eye'}`} />
                    </button>
                  </div>

                  <div className="display-6 fw-bold text-dark mb-3">
                    {isVisible ? formatCurrency(account.availableBalance) : getMaskedBalance()}
                  </div>

                  <div className="row g-3">
                    <div className="col-6">
                      <div className="small text-secondary mb-1">Blocked</div>
                      <div className="fw-semibold text-dark">{formatCurrency(account.blockedBalance)}</div>
                    </div>
                    <div className="col-6">
                      <div className="small text-secondary mb-1">Status</div>
                      <div className="fw-semibold text-dark">{getAccountStatus(account)}</div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-12">
            <div className="rounded-4 border bg-body-tertiary p-4 text-center text-secondary">
              No active accounts found yet.
            </div>
          </div>
        )}
      </div>
    </section>
  );

  const supportSection = (
    <section className="row g-4 align-items-stretch">
      <div className="col-12 col-xl-7">
        <article className="bg-white rounded-4 shadow-sm border h-100">
          <div className="p-4">
            <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
              <div>
                <h2 className="h4 fw-bold text-dark mb-1">Withdrawal Tokens</h2>
                <p className="mb-0 text-secondary">
                  Active withdrawal requests, pending amount, linked account, and branch expiry details.
                </p>
              </div>
              <Link
                to={APP_ROUTES.CUSTOMER_TRANSACTIONS}
                className="btn btn-outline-primary rounded-pill px-4"
              >
                Payments
              </Link>
            </div>

            <div className="row g-3 mb-4">
              <div className="col-12 col-md-4">
                <div className="rounded-4 border p-3 h-100 bg-body-tertiary">
                  <div className="small text-secondary mb-1">Active Tokens</div>
                  <div className="fw-bold text-dark fs-4">{formatNumber(pendingWithdrawals.length)}</div>
                </div>
              </div>
              <div className="col-12 col-md-4">
                <div className="rounded-4 border p-3 h-100 bg-body-tertiary">
                  <div className="small text-secondary mb-1">Pending Amount</div>
                  <div className="fw-bold text-dark fs-4">{formatCurrency(pendingWithdrawalTotal)}</div>
                </div>
              </div>
              <div className="col-12 col-md-4">
                <div className="rounded-4 border p-3 h-100 bg-body-tertiary">
                  <div className="small text-secondary mb-1">Next Expiry</div>
                  <div className="fw-semibold text-dark">
                    {nextWithdrawalExpiry
                      ? formatDateTime(nextWithdrawalExpiry.expiresAt)
                      : 'No pending token'}
                  </div>
                </div>
              </div>
            </div>

            {pendingWithdrawals.length ? (
              <div className="d-grid gap-3">
                {pendingWithdrawals.slice(0, 3).map((request) => (
                  <div className="rounded-4 border p-3 bg-body-tertiary" key={request.withdrawalRequestId}>
                    <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
                      <div>
                        <div className="small text-secondary mb-1">Token</div>
                        <div className="fw-bold text-dark">{request.token}</div>
                      </div>
                      <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(request.status)}`}>
                        {request.status}
                      </span>
                    </div>
                    <div className="row g-3">
                      <div className="col-12 col-md-4">
                        <div className="small text-secondary mb-1">Amount</div>
                        <div className="fw-semibold text-dark">{formatCurrency(request.amount)}</div>
                      </div>
                      <div className="col-12 col-md-4">
                        <div className="small text-secondary mb-1">Account</div>
                        <div className="fw-semibold text-dark">{request.accountNumber}</div>
                      </div>
                      <div className="col-12 col-md-4">
                        <div className="small text-secondary mb-1">Expires</div>
                        <div className="fw-semibold text-dark">{formatDateTime(request.expiresAt)}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-4 border p-4 bg-body-tertiary text-secondary">
                No active withdrawal tokens right now.
              </div>
            )}
          </div>
        </article>
      </div>

      <div className="col-12 col-xl-5">
        <div className="d-grid gap-4 h-100">
          <article className="bg-white rounded-4 shadow-sm border">
            <div className="p-4">
              <h2 className="h4 fw-bold text-dark mb-3">Quick Actions</h2>
              <div className="d-grid gap-3">
                {quickActions.map((action) => (
                  <Link to={action.path} key={action.label} className="text-decoration-none">
                    <div className="border rounded-4 p-3 bg-white">
                      <div className="d-flex align-items-start gap-3">
                        <div className={`btn ${action.buttonClass} rounded-4 px-3 py-2`}>
                          <i className={`bi ${action.icon}`} />
                        </div>
                        <div>
                          <div className="fw-semibold text-dark">{action.label}</div>
                          <div className="text-secondary">{action.description}</div>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </article>

          <article className="bg-white rounded-4 shadow-sm border">
            <div className="p-4">
              <h2 className="h4 fw-bold text-dark mb-3">Need Help?</h2>
              <p className="text-secondary mb-4">
                Use the support sections across the portal to manage accounts, beneficiaries, loans, and statements.
              </p>
              <div className="d-grid gap-2">
                <Link to={APP_ROUTES.PROFILE} className="btn btn-primary rounded-pill px-4 py-2 fw-semibold">
                  Profile & Support
                </Link>
                <Link to={APP_ROUTES.CUSTOMER_BENEFICIARIES} className="btn btn-outline-secondary rounded-pill px-4 py-2 fw-semibold">
                  Beneficiaries
                </Link>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );

  if (dashboardState.isLoading) {
    return (
      <AppShellLayout>
        <div className="bg-white rounded-4 shadow-sm border d-flex justify-content-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      </AppShellLayout>
    );
  }

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        {flashMessage.text ? (
          <div className={`alert alert-${flashMessage.type} rounded-4 border-0 mb-0`}>
            {flashMessage.text}
          </div>
        ) : null}

        {dashboardState.errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0 mb-0">
            {dashboardState.errorMessage}
          </div>
        ) : null}
        {dashboardHeaderSection}
        {metricsSection}
        {recentActivitySection}
        {accountsSection}
        {supportSection}
      </div>
    </AppShellLayout>
  );
}

export default CustomerDashboardPage;
