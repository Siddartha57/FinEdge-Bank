import { useEffect, useMemo, useRef, useState } from 'react';

import { Link } from 'react-router-dom';

import { APP_ROUTES } from 'constants/routes';
import AppShellLayout from 'layouts/AppShellLayout';
import { branchService } from 'services/branchService';
import { customerAccountService } from 'services/customerAccountService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import { formatCurrency, formatNumber } from 'utils/formatters';
import { validateOpenAccountForm } from 'utils/formValidation';
import { getBranchDisplayId } from 'utils/referenceIds';

const FINEDGE_BANK_ID = 3;
const DEFAULT_PAGE_SIZE = 5;
const DEFAULT_OPEN_FORM = {
  accountType: 'Savings',
  branchId: '',
  initialDeposit: '',
  nomineeDetails: '',
  fundingAccountId: '',
};
const ACCOUNT_TYPE_OPTIONS = [
  {
    value: 'Savings',
    title: 'Savings Account',
    description: 'For salary credits, daily spending, and personal savings.',
  },
  {
    value: 'Current',
    title: 'Current Account',
    description: 'For higher transaction frequency and business operations.',
  },
];

const createAccountsState = () => ({
  isLoading: true,
  errorMessage: '',
  items: [],
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalCount: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false,
});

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

const maskAccountNumber = (value, fallback = 'N/A') => {
  const normalizedValue = String(value || '').trim();

  if (!normalizedValue) {
    return fallback;
  }

  return `**** ${normalizedValue.slice(-4)}`;
};

const getAccountStatus = (account) => {
  if (account.isCloseRequested) {
    return {
      label: 'Closure Requested',
      badgeClass: 'bg-warning-subtle text-warning-emphasis',
    };
  }

  if (account.isActive) {
    return {
      label: 'Active',
      badgeClass: 'bg-success-subtle text-success-emphasis',
    };
  }

  if (account.closeRequestedDate) {
    return {
      label: 'Closed',
      badgeClass: 'bg-secondary-subtle text-secondary-emphasis',
    };
  }

  return {
    label: 'Pending Approval',
    badgeClass: 'bg-info-subtle text-info-emphasis',
  };
};

const isFundingEligibleAccount = (account) =>
  Boolean(account?.isActive) && !account?.isCloseRequested && !account?.closeRequestedDate;

function CustomerAccountsPage() {
  const openAccountSectionRef = useRef(null);
  const [searchValue, setSearchValue] = useState('');
  const [accountsState, setAccountsState] = useState(createAccountsState);
  const [branchState, setBranchState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [fundingAccountsState, setFundingAccountsState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [openAccountState, setOpenAccountState] = useState({
    isSubmitting: false,
    errorMessage: '',
    form: DEFAULT_OPEN_FORM,
  });
  const [openAccountErrors, setOpenAccountErrors] = useState({});
  const [openAccountTouched, setOpenAccountTouched] = useState({});
  const [balanceModalState, setBalanceModalState] = useState({
    isOpen: false,
    isLoading: false,
    errorMessage: '',
    account: null,
    balance: null,
  });
  const [flashMessage, setFlashMessage] = useState({
    type: '',
    text: '',
  });

  const loadAccounts = async ({ page, pageSize } = {}) => {
    const targetPage = page ?? accountsState.page;
    const targetPageSize = pageSize ?? accountsState.pageSize;

    setAccountsState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
    }));

    try {
      const response = await customerAccountService.getMyAccounts({
        page: targetPage,
        pageSize: targetPageSize,
      });

      setAccountsState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: '',
        items: filterVisibleAccounts(response.items || []),
        page: response.page || targetPage,
        pageSize: response.pageSize || targetPageSize,
        totalCount: response.totalCount || 0,
        totalPages: response.totalPages || 1,
        hasPreviousPage: Boolean(response.hasPreviousPage),
        hasNextPage: Boolean(response.hasNextPage),
      }));
    } catch (error) {
      setAccountsState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: error.message || 'Unable to load your accounts.',
      }));
    }
  };

  useEffect(() => {
    loadAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountsState.page, accountsState.pageSize]);

  useEffect(() => {
    let isMounted = true;

    const loadBranches = async () => {
      setBranchState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await branchService.getBranchesByBank(FINEDGE_BANK_ID, {
          page: 1,
          pageSize: 100,
        });

        if (!isMounted) {
          return;
        }

        setBranchState({
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setBranchState({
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
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadFundingAccounts = async () => {
      setFundingAccountsState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const firstPage = await customerAccountService.getMyAccounts({
          page: 1,
          pageSize: 100,
        });

        const remainingRequests = [];
        const totalPages = firstPage.totalPages || 1;

        for (let page = 2; page <= totalPages; page += 1) {
          remainingRequests.push(
            customerAccountService.getMyAccounts({
              page,
              pageSize: 100,
            })
          );
        }

        const remainingResponses = remainingRequests.length
          ? await Promise.all(remainingRequests)
          : [];

        if (!isMounted) {
          return;
        }

        const allAccounts = [firstPage, ...remainingResponses]
          .flatMap((response) => response.items || []);
        const eligibleAccounts = filterVisibleAccounts(allAccounts).filter(isFundingEligibleAccount);

        setFundingAccountsState({
          isLoading: false,
          errorMessage: '',
          items: eligibleAccounts,
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setFundingAccountsState({
          isLoading: false,
          errorMessage:
            error.message || 'Unable to load existing accounts for opening balance transfer.',
          items: [],
        });
      }
    };

    loadFundingAccounts();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!flashMessage.text) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFlashMessage({ type: '', text: '' });
    }, 4000);

    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  const selectedBranch = useMemo(
    () =>
      branchState.items.find(
        (branch) => String(branch.branchId) === String(openAccountState.form.branchId)
      ) || null,
    [branchState.items, openAccountState.form.branchId]
  );
  const hasFundingAccounts = fundingAccountsState.items.length > 0;
  const selectedFundingAccount = useMemo(
    () =>
      fundingAccountsState.items.find(
        (account) => String(account.accountId) === String(openAccountState.form.fundingAccountId)
      ) || null,
    [fundingAccountsState.items, openAccountState.form.fundingAccountId]
  );

  const normalizedSearchValue = searchValue.trim().toLowerCase();

  const filteredAccounts = useMemo(() => {
    if (!normalizedSearchValue) {
      return accountsState.items;
    }

    return accountsState.items.filter((account) =>
      [
        account.accountNumber,
        account.accountType,
        account.branchName,
        account.ifscCode,
        getAccountStatus(account).label,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedSearchValue))
    );
  }, [accountsState.items, normalizedSearchValue]);

  const sortedAccounts = useMemo(
    () =>
      [...filteredAccounts].sort((left, right) => {
        if (left.isActive !== right.isActive) {
          return left.isActive ? -1 : 1;
        }

        return new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime();
      }),
    [filteredAccounts]
  );

  const featuredAccounts = useMemo(() => sortedAccounts.slice(0, 2), [sortedAccounts]);

  const recentAccountRecords = useMemo(
    () =>
      [...filteredAccounts].sort(
        (left, right) => new Date(right.createdAt || 0).getTime() - new Date(left.createdAt || 0).getTime()
      ),
    [filteredAccounts]
  );

  const summaryStats = useMemo(() => {
    const activeCount = accountsState.items.filter((account) => account.isActive).length;
    const pendingCount = accountsState.items.filter(
      (account) => !account.isActive && !account.isCloseRequested && !account.closeRequestedDate
    ).length;
    const totalAvailableBalance = filteredAccounts.reduce(
      (sum, account) => sum + Number(account.availableBalance || 0),
      0
    );

    return [
      { label: 'Accounts On This Page', value: formatNumber(accountsState.items.length) },
      { label: 'Active', value: formatNumber(activeCount) },
      { label: 'Pending', value: formatNumber(pendingCount) },
      { label: 'Available Balance', value: formatCurrency(totalAvailableBalance) },
    ];
  }, [accountsState.items, filteredAccounts]);

  const handleOpenAccountChange = (field, value) => {
    const nextForm = {
      ...openAccountState.form,
      [field]: value,
    };

    setOpenAccountState((current) => ({
      ...current,
      errorMessage: '',
      form: nextForm,
    }));
    setOpenAccountErrors(
      validateOpenAccountForm(nextForm, {
        requiresFundingAccount: hasFundingAccounts,
      })
    );
  };

  const handleOpenAccountBlur = (field) => {
    setOpenAccountTouched((current) => ({
      ...current,
      [field]: true,
    }));
    setOpenAccountErrors(
      validateOpenAccountForm(openAccountState.form, {
        requiresFundingAccount: hasFundingAccounts,
      })
    );
  };

  const handleScrollToOpenAccount = () => {
    openAccountSectionRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  const handleOpenAccountSubmit = async (event) => {
    event.preventDefault();

    const payload = {
      accountType: openAccountState.form.accountType,
      branchId: Number(openAccountState.form.branchId),
      initialDeposit: Number(openAccountState.form.initialDeposit),
      nomineeDetails: openAccountState.form.nomineeDetails.trim(),
      fundingAccountId: hasFundingAccounts ? Number(openAccountState.form.fundingAccountId) : 0,
    };

    const validationErrors = validateOpenAccountForm(openAccountState.form, {
      requiresFundingAccount: hasFundingAccounts,
    });

    if (Object.keys(validationErrors).length) {
      setOpenAccountTouched(
        Object.keys(validationErrors).reduce(
          (accumulator, field) => ({ ...accumulator, [field]: true }),
          {}
        )
      );
      setOpenAccountErrors(validationErrors);
      setOpenAccountState((current) => ({
        ...current,
        errorMessage: Object.values(validationErrors).find(Boolean) || '',
      }));
      return;
    }

    setOpenAccountState((current) => ({
      ...current,
      isSubmitting: true,
      errorMessage: '',
    }));

    try {
      const response = await customerAccountService.openAccount(payload);

      setOpenAccountState({
        isSubmitting: false,
        errorMessage: '',
        form: DEFAULT_OPEN_FORM,
      });
      setOpenAccountErrors({});
      setOpenAccountTouched({});

      setFlashMessage({
        type: 'success',
        text: `Account opening request submitted for ${response.accountNumber}. It will be active after employee approval.`,
      });

      setAccountsState((current) => ({
        ...current,
        page: 1,
      }));
      setFundingAccountsState((current) => ({
        ...current,
        items: current.items.filter(isFundingEligibleAccount),
      }));
      await loadAccounts({ page: 1, pageSize: accountsState.pageSize });
    } catch (error) {
      setOpenAccountState((current) => ({
        ...current,
        isSubmitting: false,
        errorMessage: error.message || 'Unable to submit the account opening request.',
      }));
    }
  };

  const handleViewBalance = async (account) => {
    setBalanceModalState({
      isOpen: true,
      isLoading: true,
      errorMessage: '',
      account,
      balance: null,
    });

    try {
      const response = await customerAccountService.getBalance(account.accountId);
      setBalanceModalState({
        isOpen: true,
        isLoading: false,
        errorMessage: '',
        account,
        balance: response,
      });
    } catch (error) {
      setBalanceModalState({
        isOpen: true,
        isLoading: false,
        errorMessage: error.message || 'Unable to load account balance.',
        account,
        balance: null,
      });
    }
  };

  const visibleOpenAccountErrors = Object.fromEntries(
    Object.entries(openAccountErrors).map(([field, value]) => [field, openAccountTouched[field] ? value : ''])
  );

  const overviewSection = (
    <section className="bg-white border rounded-4 shadow-sm p-4 p-lg-5">
      <div className="row g-4 align-items-start">
        <div className="col-12 col-xl-7">
          <div className="small text-uppercase fw-semibold text-primary mb-2">
            Accounts Workspace
          </div>
          <h1 className="fw-bold mb-2 text-dark">Accounts Overview</h1>
          <p className="mb-0 text-secondary fs-5">
            Review balances, open a new account, and track request status from one place.
          </p>
        </div>

        <div className="col-12 col-xl-5">
          <div className="d-flex flex-column gap-3">
            <div className="input-group input-group-lg">
              <span className="input-group-text bg-white border-end-0">
                <i className="bi bi-search text-secondary" />
              </span>
              <input
                id="customer-account-search"
                type="search"
                className="form-control border-start-0"
                value={searchValue}
                onChange={(event) => setSearchValue(event.target.value)}
                placeholder="Search account number, branch, IFSC, or status..."
              />
            </div>

            <div className="d-flex flex-wrap gap-2 justify-content-xl-end">
              <button
                type="button"
                className="btn btn-primary rounded-pill px-4 py-2 fw-semibold"
                onClick={handleScrollToOpenAccount}
              >
                <i className="bi bi-plus-lg me-2" />
                Open Account
              </button>
              <Link
                to={APP_ROUTES.PROFILE}
                className="btn btn-outline-secondary rounded-pill px-4 py-2 fw-semibold"
              >
                Manage Closures
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="row g-3 mt-1">
        {summaryStats.map((item) => (
          <div className="col-12 col-sm-6 col-xl-3" key={item.label}>
            <div className="h-100 bg-body-tertiary border rounded-4 p-3 p-lg-4">
              <div className="small text-uppercase fw-semibold text-secondary mb-2">
                {item.label}
              </div>
              <div className="fw-bold text-dark fs-3">{item.value}</div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );

  const pageAlerts = (
    <>
      {flashMessage.text ? (
        <div className={`alert alert-${flashMessage.type} rounded-4 border-0 mb-0`}>
          {flashMessage.text}
        </div>
      ) : null}

      {accountsState.errorMessage ? (
        <div className="alert alert-danger rounded-4 border-0 mb-0">
          {accountsState.errorMessage}
        </div>
      ) : null}

      {branchState.errorMessage ? (
        <div className="alert alert-warning rounded-4 border-0 mb-0">
          {branchState.errorMessage}
        </div>
      ) : null}

      {fundingAccountsState.errorMessage ? (
        <div className="alert alert-warning rounded-4 border-0 mb-0">
          {fundingAccountsState.errorMessage}
        </div>
      ) : null}
    </>
  );

  const myAccountsSection = (
    <section className="bg-white border rounded-4 shadow-sm p-4">
      <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
        <div>
          <h2 className="fw-bold text-dark mb-1">My Accounts</h2>
          <p className="mb-0 text-secondary">
            This section uses account type, account number, branch, balance, and status from your current account feed.
          </p>
        </div>
        <Link
          to={APP_ROUTES.CUSTOMER_TRANSACTIONS}
          className="fw-semibold text-primary d-inline-flex align-items-center gap-2"
        >
          View All Activity
          <i className="bi bi-chevron-right small" />
        </Link>
      </div>

      {accountsState.isLoading ? (
        <div className="d-flex justify-content-center py-5">
          <div className="spinner-border text-primary" role="status" />
        </div>
      ) : (
        <>
          <div className="row g-4">
            {featuredAccounts.map((account, index) => {
              const status = getAccountStatus(account);
              const isPrimaryCard = index === 0 && status.label === 'Active';

              return (
                <div className="col-12 col-xl-4" key={account.accountId}>
                  <article
                    className={`h-100 rounded-4 shadow-sm p-4 d-flex flex-column ${
                      isPrimaryCard ? 'bg-primary text-white border-0' : 'bg-white border'
                    }`}
                  >
                    <div className="d-flex align-items-start justify-content-between gap-3 mb-4">
                      <div>
                        <div
                          className={`small text-uppercase fw-semibold mb-2 ${
                            isPrimaryCard ? 'text-white-50' : 'text-secondary'
                          }`}
                        >
                          {account.accountType} Account
                        </div>
                        <div className="fw-bold fs-4">{maskAccountNumber(account.accountNumber)}</div>
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <span className={`badge rounded-pill px-3 py-2 ${status.badgeClass}`}>
                          {status.label}
                        </span>
                        <button
                          type="button"
                          className={`btn btn-sm rounded-circle ${
                            isPrimaryCard ? 'btn-outline-light' : 'btn-outline-primary'
                          }`}
                          onClick={() => handleViewBalance(account)}
                          aria-label={`View ${account.accountNumber} balance details`}
                        >
                          <i className="bi bi-eye" />
                        </button>
                      </div>
                    </div>

                    <div className={`small mb-2 ${isPrimaryCard ? 'text-white-50' : 'text-secondary'}`}>
                      Available Balance
                    </div>
                    <div className="fw-bold mb-4 display-6">{formatCurrency(account.availableBalance)}</div>

                    <div className="row g-3 mb-4">
                      <div className="col-6">
                        <div
                          className={`small text-uppercase fw-semibold mb-1 ${
                            isPrimaryCard ? 'text-white-50' : 'text-secondary'
                          }`}
                        >
                          Blocked
                        </div>
                        <div className="fw-semibold">{formatCurrency(account.blockedBalance)}</div>
                      </div>
                      <div className="col-6">
                        <div
                          className={`small text-uppercase fw-semibold mb-1 ${
                            isPrimaryCard ? 'text-white-50' : 'text-secondary'
                          }`}
                        >
                          Opened
                        </div>
                        <div className="fw-semibold">{formatShortDate(account.createdAt)}</div>
                      </div>
                      <div className="col-12">
                        <div
                          className={`small text-uppercase fw-semibold mb-1 ${
                            isPrimaryCard ? 'text-white-50' : 'text-secondary'
                          }`}
                        >
                          Branch
                        </div>
                        <div className="fw-semibold">
                          {account.branchName || 'N/A'}
                          {account.ifscCode ? ` - ${account.ifscCode}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="d-flex flex-wrap gap-2 mt-auto">
                      <Link
                        to={APP_ROUTES.CUSTOMER_TRANSACTIONS}
                        className={`btn btn-sm rounded-pill px-3 py-2 fw-semibold ${
                          isPrimaryCard ? 'btn-light' : 'btn-outline-primary'
                        }`}
                      >
                        View Transactions
                      </Link>
                      <Link
                        to={APP_ROUTES.CUSTOMER_REPORTS}
                        className={`btn btn-sm rounded-pill px-3 py-2 fw-semibold ${
                          isPrimaryCard ? 'btn-outline-light' : 'btn-outline-secondary'
                        }`}
                      >
                        Download
                      </Link>
                    </div>
                  </article>
                </div>
              );
            })}

            <div className="col-12 col-xl-4">
              <button
                type="button"
                className="btn h-100 w-100 border rounded-4 bg-body-tertiary shadow-sm d-flex flex-column align-items-center justify-content-center gap-3 p-4 text-center"
                onClick={handleScrollToOpenAccount}
              >
                <span className="btn btn-light rounded-circle disabled border">
                  <i className="bi bi-plus-lg" />
                </span>
                <span className="fw-bold text-dark fs-4">Open a New Account</span>
                <span className="text-secondary">
                  Start a fresh request with branch, deposit, and nominee details.
                </span>
              </button>
            </div>
          </div>

          {!featuredAccounts.length ? (
            <div className="rounded-4 border bg-body-tertiary p-4 text-center text-secondary mt-4">
              No accounts matched the current search on this page.
            </div>
          ) : null}

          {sortedAccounts.length > featuredAccounts.length ? (
            <div className="pt-4 text-secondary">
              Showing {featuredAccounts.length} featured accounts from {sortedAccounts.length} matched results on this page.
            </div>
          ) : null}
        </>
      )}
    </section>
  );

  const openAccountSection = (
    <section
      ref={openAccountSectionRef}
      className="bg-white border rounded-4 shadow-sm overflow-hidden"
    >
      <div className="p-4 p-lg-5 border-bottom">
        <h2 className="fw-bold text-dark mb-2">Open a New Account</h2>
        <p className="mb-0 text-secondary fs-5">
          This form is wired to the current account opening endpoint, so it uses account type, branch, initial deposit, nominee details, and your funding account whenever you already hold an active account.
        </p>
      </div>

      <div className="p-4 p-lg-5">
        {openAccountState.errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0">
            {openAccountState.errorMessage}
          </div>
        ) : null}

        <form className="row g-4" onSubmit={handleOpenAccountSubmit}>
          <div className="col-12 col-xl-6">
            <div className="fw-semibold text-dark mb-3">Step 1: Account Type</div>
            <div className="row g-3">
              {ACCOUNT_TYPE_OPTIONS.map((option) => {
                const isSelected = openAccountState.form.accountType === option.value;

                return (
                  <div className="col-12 col-md-6" key={option.value}>
                    <button
                      type="button"
                      className={`btn w-100 h-100 text-start border rounded-4 p-3 ${
                        isSelected
                          ? 'border-primary bg-primary-subtle text-primary-emphasis'
                          : 'bg-white text-dark'
                      } ${visibleOpenAccountErrors.accountType ? 'border-danger' : ''}`}
                      onClick={() => handleOpenAccountChange('accountType', option.value)}
                    >
                      <span className="d-flex justify-content-between align-items-start gap-3 mb-2">
                        <span className="fw-bold">{option.title}</span>
                        {isSelected ? <i className="bi bi-check-circle-fill text-primary" /> : null}
                      </span>
                      <span className="d-block small text-secondary">
                        {option.description}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
            {visibleOpenAccountErrors.accountType ? (
              <div className="invalid-feedback d-block">{visibleOpenAccountErrors.accountType}</div>
            ) : null}
          </div>

          <div className="col-12 col-xl-6">
            <label className="form-label fw-semibold text-dark">Step 2: Select Branch</label>
            <div className="input-group">
              <span className="input-group-text bg-white border-end-0">
                <i className="bi bi-geo-alt text-secondary" />
              </span>
              <select
                className={`form-select border-start-0 ${visibleOpenAccountErrors.branchId ? 'is-invalid' : ''}`}
                value={openAccountState.form.branchId}
                onChange={(event) => handleOpenAccountChange('branchId', event.target.value)}
                onBlur={() => handleOpenAccountBlur('branchId')}
                disabled={branchState.isLoading}
              >
                <option value="">Select branch</option>
                {branchState.items.map((branch) => (
                  <option value={branch.branchId} key={branch.branchId}>
                    {branch.branchName} ({branch.ifscCode})
                  </option>
                ))}
              </select>
            </div>
            {visibleOpenAccountErrors.branchId ? (
              <div className="invalid-feedback d-block">{visibleOpenAccountErrors.branchId}</div>
            ) : null}
            <div className="form-text">
              {selectedBranch
                ? `${selectedBranch.branchName}${selectedBranch.city ? `, ${selectedBranch.city}` : ''}${selectedBranch.ifscCode ? ` - ${selectedBranch.ifscCode}` : ''}`
                : 'Choose the branch where this account should be opened.'}
            </div>
          </div>

          <div className="col-12 col-xl-6">
            <label className="form-label fw-semibold text-dark">Step 3: Initial Deposit</label>
            <div className="input-group">
              <span className="input-group-text bg-white">Rs</span>
              <input
                type="number"
                min="500"
                step="0.01"
                className={`form-control ${visibleOpenAccountErrors.initialDeposit ? 'is-invalid' : ''}`}
                value={openAccountState.form.initialDeposit}
                onChange={(event) => handleOpenAccountChange('initialDeposit', event.target.value)}
                onBlur={() => handleOpenAccountBlur('initialDeposit')}
                placeholder="Enter opening deposit"
              />
            </div>
            {visibleOpenAccountErrors.initialDeposit ? (
              <div className="invalid-feedback d-block">{visibleOpenAccountErrors.initialDeposit}</div>
            ) : null}
            <div className="form-text">
              Minimum opening deposit is Rs 500.
            </div>
          </div>

          {hasFundingAccounts ? (
            <div className="col-12 col-xl-6">
              <label className="form-label fw-semibold text-dark">
                Step 4: Transfer Opening Amount From
              </label>
              <div className="input-group">
                <span className="input-group-text bg-white border-end-0">
                  <i className="bi bi-arrow-left-right text-secondary" />
                </span>
                <select
                  className={`form-select border-start-0 ${
                    visibleOpenAccountErrors.fundingAccountId ? 'is-invalid' : ''
                  }`}
                  value={openAccountState.form.fundingAccountId}
                  onChange={(event) =>
                    handleOpenAccountChange('fundingAccountId', event.target.value)
                  }
                  onBlur={() => handleOpenAccountBlur('fundingAccountId')}
                  disabled={fundingAccountsState.isLoading}
                >
                  <option value="">Select your account</option>
                  {fundingAccountsState.items.map((account) => (
                    <option value={account.accountId} key={account.accountId}>
                      {account.accountType} | {account.accountNumber} | {formatCurrency(account.availableBalance)}
                    </option>
                  ))}
                </select>
              </div>
              {visibleOpenAccountErrors.fundingAccountId ? (
                <div className="invalid-feedback d-block">
                  {visibleOpenAccountErrors.fundingAccountId}
                </div>
              ) : null}
              <div className="form-text">
                {selectedFundingAccount
                  ? `Opening deposit will be transferred from ${maskAccountNumber(
                      selectedFundingAccount.accountNumber
                    )} with ${formatCurrency(selectedFundingAccount.availableBalance)} available.`
                  : 'Choose one of your active accounts to transfer the opening amount.'}
              </div>
            </div>
          ) : null}

          <div className="col-12 col-xl-6">
            <label className="form-label fw-semibold text-dark">
              Step {hasFundingAccounts ? '5' : '4'}: Nominee Details
            </label>
            <div className="input-group">
              <span className="input-group-text bg-white border-end-0">
                <i className="bi bi-person text-secondary" />
              </span>
              <input
                type="text"
                className={`form-control border-start-0 ${
                  visibleOpenAccountErrors.nomineeDetails ? 'is-invalid' : ''
                }`}
                value={openAccountState.form.nomineeDetails}
                onChange={(event) => handleOpenAccountChange('nomineeDetails', event.target.value)}
                onBlur={() => handleOpenAccountBlur('nomineeDetails')}
                placeholder="Enter nominee full name"
              />
            </div>
            {visibleOpenAccountErrors.nomineeDetails ? (
              <div className="invalid-feedback d-block">
                {visibleOpenAccountErrors.nomineeDetails}
              </div>
            ) : null}
            <div className="form-text">
              Nominee details are currently required by the existing account opening flow.
            </div>
          </div>

          <div className="col-12">
            <div className="alert alert-primary-subtle border rounded-4 mb-0">
              {hasFundingAccounts
                ? 'Your opening deposit will be debited from the selected existing account. New account requests appear below with their current status.'
                : 'New account requests appear below with their current status. Once your first account is active, future account openings can be funded from it directly.'}
            </div>
          </div>

          <div className="col-12">
            <button
              type="submit"
              className="btn btn-primary btn-lg w-100 rounded-pill fw-semibold"
              disabled={openAccountState.isSubmitting}
            >
              {openAccountState.isSubmitting ? 'Submitting Account Request...' : 'Submit Account Request'}
            </button>
          </div>
        </form>
      </div>
    </section>
  );

  const requestsSection = (
    <section className="bg-white border rounded-4 shadow-sm overflow-hidden">
      <div className="p-4 p-lg-5 border-bottom">
        <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div>
            <h2 className="fw-bold text-dark mb-2">Recent Account Requests</h2>
            <p className="mb-0 text-secondary fs-5">
              Track request date, account type, branch, balance snapshot, and status from your current account list.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline-secondary rounded-circle"
            onClick={() => loadAccounts({ page: accountsState.page, pageSize: accountsState.pageSize })}
            aria-label="Refresh account list"
          >
            <i className="bi bi-arrow-clockwise" />
          </button>
        </div>
      </div>

      <div className="p-4 p-lg-5">
        {accountsState.isLoading ? (
          <div className="d-flex justify-content-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th className="py-3 fw-medium text-secondary">Request Date</th>
                    <th className="py-3 fw-medium text-secondary">Account Type</th>
                    <th className="py-3 fw-medium text-secondary">Branch</th>
                    <th className="py-3 fw-medium text-secondary">Account Number</th>
                    <th className="py-3 fw-medium text-secondary text-end">Available</th>
                    <th className="py-3 fw-medium text-secondary">Status</th>
                    <th className="py-3 fw-medium text-secondary text-end">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {recentAccountRecords.length ? (
                    recentAccountRecords.map((account) => {
                      const status = getAccountStatus(account);

                      return (
                        <tr key={account.accountId}>
                          <td className="py-3 text-dark">
                            <div className="fw-semibold">{formatShortDate(account.createdAt)}</div>
                            <div className="small text-secondary">{formatDateTime(account.createdAt)}</div>
                          </td>
                          <td className="py-3 text-dark">
                            <div className="fw-semibold">{account.accountType}</div>
                            <div className="small text-secondary">
                              {account.isActive ? 'Ready for transactions' : 'Awaiting final status update'}
                            </div>
                          </td>
                          <td className="py-3 text-dark">
                            <div>{account.branchName || 'N/A'}</div>
                            <div className="small text-secondary">
                              {account.ifscCode || getBranchDisplayId(account) || 'No branch code'}
                            </div>
                          </td>
                          <td className="py-3 text-dark">
                            <div className="fw-semibold">{account.accountNumber}</div>
                            <div className="small text-secondary">{maskAccountNumber(account.accountNumber)}</div>
                          </td>
                          <td className="py-3 text-end fw-semibold text-dark">
                            {formatCurrency(account.availableBalance)}
                          </td>
                          <td className="py-3">
                            <span className={`badge rounded-pill px-3 py-2 ${status.badgeClass}`}>
                              {status.label}
                            </span>
                          </td>
                          <td className="py-3 text-end">
                            <div className="d-flex justify-content-end gap-2 flex-wrap">
                              <Link
                                to={account.isCloseRequested ? APP_ROUTES.PROFILE : APP_ROUTES.CUSTOMER_REPORTS}
                                className="btn btn-outline-secondary btn-sm rounded-pill px-3"
                              >
                                {account.isCloseRequested ? 'Profile' : 'Download'}
                              </Link>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="7" className="py-5 text-center text-secondary">
                        No account records matched the current search on this page.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 pt-4">
              <div className="text-secondary">
                Page {accountsState.page} of {accountsState.totalPages} | {formatNumber(accountsState.totalCount)} total records
              </div>

              <div className="d-flex flex-wrap gap-3 align-items-center">
                <Link
                  to={APP_ROUTES.PROFILE}
                  className="fw-semibold text-primary d-inline-flex align-items-center gap-2"
                >
                  Manage closure requests
                  <i className="bi bi-chevron-right small" />
                </Link>

                <div className="btn-group" role="group" aria-label="Customer account pagination">
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setAccountsState((current) => ({ ...current, page: current.page - 1 }))}
                    disabled={!accountsState.hasPreviousPage}
                  >
                    Previous
                  </button>
                  <button type="button" className="btn btn-outline-secondary" disabled>
                    {accountsState.page}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setAccountsState((current) => ({ ...current, page: current.page + 1 }))}
                    disabled={!accountsState.hasNextPage}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );

  const balanceModal = (
    <div
      className={`modal fade ${balanceModalState.isOpen ? 'show d-block' : ''}`}
      tabIndex="-1"
      role="dialog"
      aria-modal={balanceModalState.isOpen ? 'true' : 'false'}
      style={{
        backgroundColor: balanceModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent',
      }}
    >
      <div className="modal-dialog modal-lg modal-dialog-centered">
        <div className="modal-content rounded-4 border-0 shadow">
          <div className="modal-header border-bottom-0 pb-0">
            <div>
              <h2 className="modal-title h4 fw-bold mb-1 text-dark">Balance Details</h2>
              <p className="mb-0 text-secondary">
                {balanceModalState.account?.accountNumber || 'Selected account'}
              </p>
            </div>
            <button
              type="button"
              className="btn-close"
              aria-label="Close"
              onClick={() =>
                setBalanceModalState({
                  isOpen: false,
                  isLoading: false,
                  errorMessage: '',
                  account: null,
                  balance: null,
                })
              }
            />
          </div>

          <div className="modal-body pt-4">
            {balanceModalState.isLoading ? (
              <div className="d-flex justify-content-center py-5">
                <div className="spinner-border text-primary" role="status" />
              </div>
            ) : balanceModalState.errorMessage ? (
              <div className="alert alert-danger rounded-4 border-0 mb-0">
                {balanceModalState.errorMessage}
              </div>
            ) : balanceModalState.balance ? (
              <div className="row g-3">
                <div className="col-12">
                  <div className="rounded-4 border bg-body-tertiary p-4">
                    <div className="small text-secondary mb-1">Account Number</div>
                    <div className="fw-bold text-dark fs-3">{balanceModalState.balance.accountNumber}</div>
                    <div className="text-secondary pt-2">{balanceModalState.balance.accountType}</div>
                    {getBranchDisplayId(balanceModalState.account || {}) ? (
                      <div className="small text-secondary pt-2">
                        {getBranchDisplayId(balanceModalState.account || {})}
                      </div>
                    ) : null}
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="rounded-4 border p-3 h-100 bg-white">
                    <div className="small text-secondary mb-1">Balance</div>
                    <div className="fw-bold text-dark fs-3">
                      {formatCurrency(balanceModalState.balance.balance)}
                    </div>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="rounded-4 border p-3 h-100 bg-white">
                    <div className="small text-secondary mb-1">Available Balance</div>
                    <div className="fw-bold text-dark fs-3">
                      {formatCurrency(balanceModalState.balance.availableBalance)}
                    </div>
                  </div>
                </div>
                <div className="col-md-4">
                  <div className="rounded-4 border p-3 h-100 bg-white">
                    <div className="small text-secondary mb-1">Blocked Balance</div>
                    <div className="fw-bold text-dark fs-3">
                      {formatCurrency(balanceModalState.balance.blockedBalance)}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        {overviewSection}
        {pageAlerts}
        {myAccountsSection}
        {openAccountSection}
        {requestsSection}
      </div>
      {balanceModal}
    </AppShellLayout>
  );
}

export default CustomerAccountsPage;
