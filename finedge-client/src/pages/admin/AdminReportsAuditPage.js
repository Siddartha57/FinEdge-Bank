import { useEffect, useMemo, useState } from 'react';

import AppShellLayout from 'layouts/AppShellLayout';
import { reportService } from 'services/reportService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import {
  formatCurrency,
  formatNumber,
  formatRelativeTime,
} from 'utils/formatters';
import {
  getAuditDisplayId,
  getLoanDisplayId,
  getTransactionDisplayId,
} from 'utils/referenceIds';
import { formatTransactionTypeLabel, getTransactionFlowEntries } from 'utils/transactionDisplay';

const TAB_CONFIG = {
  transactions: { key: 'transactions', label: 'Transactions' },
  accounts: { key: 'accounts', label: 'Accounts' },
  loans: { key: 'loans', label: 'Loans' },
};

const DEFAULT_PAGE_SIZE = 5;
const AUDIT_PAGE_SIZE = 5;
const DATA_FETCH_PAGE_SIZE = 100;
const FILTER_ALL = 'all';
const LOAN_TYPE_OPTIONS = [
  'Home Loan',
  'Personal Loan',
  'Car Loan',
  'Education Loan',
  'Business Loan',
  'Gold Loan',
  'Agriculture Loan',
  'Two Wheeler Loan',
];

const createListState = (pageSize = DEFAULT_PAGE_SIZE) => ({
  isLoading: true,
  errorMessage: '',
  items: [],
  page: 1,
  pageSize,
  totalCount: 0,
  totalPages: 1,
  hasPreviousPage: false,
  hasNextPage: false,
});

const createTransactionFilters = () => ({
  branch: FILTER_ALL,
  transactionType: FILTER_ALL,
  status: FILTER_ALL,
  fromDate: '',
  toDate: '',
  search: '',
});

const createAccountFilters = () => ({
  branch: FILTER_ALL,
  accountType: FILTER_ALL,
  status: FILTER_ALL,
  closeRequest: FILTER_ALL,
  fromDate: '',
  toDate: '',
  search: '',
});

const createLoanFilters = () => ({
  branch: FILTER_ALL,
  loanType: FILTER_ALL,
  status: FILTER_ALL,
  fromDate: '',
  toDate: '',
  search: '',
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

const getStatusBadgeClass = (status = '') => {
  const normalizedStatus = status.toLowerCase();

  if (
    normalizedStatus.includes('active') ||
    normalizedStatus.includes('completed') ||
    normalizedStatus.includes('disbursed')
  ) {
    return 'text-success bg-success-subtle';
  }

  if (normalizedStatus.includes('pending')) {
    return 'text-warning bg-warning-subtle';
  }

  if (
    normalizedStatus.includes('inactive') ||
    normalizedStatus.includes('rejected') ||
    normalizedStatus.includes('failed')
  ) {
    return 'text-danger bg-danger-subtle';
  }

  return 'text-primary bg-primary-subtle';
};

const getActionTone = (action = '') => {
  const normalizedAction = action.toLowerCase();

  if (normalizedAction.includes('delete') || normalizedAction.includes('reject')) {
    return 'danger';
  }

  if (normalizedAction.includes('approve') || normalizedAction.includes('create')) {
    return 'success';
  }

  if (normalizedAction.includes('update') || normalizedAction.includes('change')) {
    return 'warning';
  }

  return 'info';
};

const normalizeText = (value = '') => String(value).trim().toLowerCase();

const parseDateBoundary = (value, boundary = 'start') => {
  if (!value) {
    return null;
  }

  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) {
    return null;
  }

  if (boundary === 'end') {
    return new Date(year, month - 1, day, 23, 59, 59, 999);
  }

  return new Date(year, month - 1, day, 0, 0, 0, 0);
};

const matchesDateRange = (value, fromDate, toDate) => {
  if (!fromDate && !toDate) {
    return true;
  }

  if (!value) {
    return false;
  }

  const targetDate = new Date(value);

  if (Number.isNaN(targetDate.getTime())) {
    return false;
  }

  const startDate = parseDateBoundary(fromDate, 'start');
  const endDate = parseDateBoundary(toDate, 'end');

  if (startDate && targetDate < startDate) {
    return false;
  }

  if (endDate && targetDate > endDate) {
    return false;
  }

  return true;
};

const paginateItems = (items, page, pageSize) => {
  const safePage = Math.max(1, page);
  const startIndex = (safePage - 1) * pageSize;
  return items.slice(startIndex, startIndex + pageSize);
};

const createOptionList = (values = []) =>
  Array.from(new Set(values.filter(Boolean))).sort((left, right) =>
    left.localeCompare(right)
  );

const getCurrentDateInputValue = () => new Date().toISOString().split('T')[0];

const getLast30DaysInputValue = () => {
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() - 30);
  return targetDate.toISOString().split('T')[0];
};

const loadAllPages = async (fetchPage) => {
  let page = 1;
  let totalPages = 1;
  const allItems = [];

  do {
    const response = await fetchPage(page);
    allItems.push(...(response.items || []));
    totalPages = response.totalPages || 1;
    page += 1;
  } while (page <= totalPages);

  return allItems;
};

const getTransactionBranchNames = (transaction, accountDirectory) => {
  const branchNames = new Set();

  [transaction.fromAccountNumber, transaction.toAccountNumber].forEach((accountNumber) => {
    if (!accountNumber) {
      return;
    }

    const branchName = accountDirectory.get(accountNumber)?.branchName;

    if (branchName) {
      branchNames.add(branchName);
    }
  });

  return Array.from(branchNames);
};

function AdminReportsAuditPage() {
  const [activeTab, setActiveTab] = useState(TAB_CONFIG.transactions.key);
  const [accountsState, setAccountsState] = useState(() => createListState());
  const [transactionsState, setTransactionsState] = useState(() => createListState());
  const [loansState, setLoansState] = useState(() => createListState());
  const [auditState, setAuditState] = useState(() => createListState(AUDIT_PAGE_SIZE));
  const [transactionFilters, setTransactionFilters] = useState(createTransactionFilters);
  const [accountFilters, setAccountFilters] = useState(createAccountFilters);
  const [loanFilters, setLoanFilters] = useState(createLoanFilters);

  useEffect(() => {
    let isMounted = true;

    const loadAccounts = async () => {
      setAccountsState((current) => ({ ...current, isLoading: true, errorMessage: '' }));

      try {
        const items = filterVisibleAccounts(await loadAllPages((page) =>
          reportService.getAdminAccounts({
            page,
            pageSize: DATA_FETCH_PAGE_SIZE,
            sortBy: 'Balance',
          })
        ));

        if (!isMounted) {
          return;
        }

        setAccountsState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: '',
          items,
          totalCount: items.length,
          totalPages: Math.max(1, Math.ceil(items.length / current.pageSize)),
          hasPreviousPage: false,
          hasNextPage: items.length > current.pageSize,
        }));
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setAccountsState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load accounts.',
        }));
      }
    };

    loadAccounts();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadTransactions = async () => {
      setTransactionsState((current) => ({ ...current, isLoading: true, errorMessage: '' }));

      try {
        const items = await loadAllPages((page) =>
          reportService.getAdminTransactions({
            page,
            pageSize: DATA_FETCH_PAGE_SIZE,
          })
        );

        if (!isMounted) {
          return;
        }

        setTransactionsState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: '',
          items,
          totalCount: items.length,
          totalPages: Math.max(1, Math.ceil(items.length / current.pageSize)),
          hasPreviousPage: false,
          hasNextPage: items.length > current.pageSize,
        }));
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setTransactionsState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load transactions.',
        }));
      }
    };

    loadTransactions();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadLoans = async () => {
      setLoansState((current) => ({ ...current, isLoading: true, errorMessage: '' }));

      try {
        const items = await loadAllPages((page) =>
          reportService.getAdminLoans({
            page,
            pageSize: DATA_FETCH_PAGE_SIZE,
          })
        );

        if (!isMounted) {
          return;
        }

        setLoansState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: '',
          items,
          totalCount: items.length,
          totalPages: Math.max(1, Math.ceil(items.length / current.pageSize)),
          hasPreviousPage: false,
          hasNextPage: items.length > current.pageSize,
        }));
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setLoansState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load loans.',
        }));
      }
    };

    loadLoans();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    const loadAuditLogs = async () => {
      setAuditState((current) => ({ ...current, isLoading: true, errorMessage: '' }));

      try {
        const response = await reportService.getAuditLogs(auditState.page, auditState.pageSize);

        if (!isMounted) {
          return;
        }

        setAuditState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: '',
          items: response.items || [],
          page: response.page || current.page,
          pageSize: response.pageSize || current.pageSize,
          totalCount: response.totalCount || 0,
          totalPages: response.totalPages || 1,
          hasPreviousPage: Boolean(response.hasPreviousPage),
          hasNextPage: Boolean(response.hasNextPage),
        }));
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setAuditState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load audit logs.',
        }));
      }
    };

    loadAuditLogs();

    return () => {
      isMounted = false;
    };
  }, [auditState.page, auditState.pageSize]);

  useEffect(() => {
    setTransactionsState((current) => ({ ...current, page: 1 }));
  }, [transactionFilters]);

  useEffect(() => {
    setAccountsState((current) => ({ ...current, page: 1 }));
  }, [accountFilters]);

  useEffect(() => {
    setLoansState((current) => ({ ...current, page: 1 }));
  }, [loanFilters]);

  const accountDirectory = useMemo(
    () =>
      new Map(
        accountsState.items.map((account) => [
          account.accountNumber,
          {
            branchName: account.branchName,
            ifscCode: account.ifscCode,
            accountType: account.accountType,
            isActive: account.isActive,
          },
        ])
      ),
    [accountsState.items]
  );

  const branchOptions = useMemo(
    () => createOptionList(accountsState.items.map((account) => account.branchName)),
    [accountsState.items]
  );

  const accountTypeOptions = useMemo(
    () => createOptionList(accountsState.items.map((account) => account.accountType)),
    [accountsState.items]
  );

  const transactionTypeOptions = useMemo(
    () =>
      createOptionList(
        transactionsState.items.map((transaction) => transaction.transactionType)
      ),
    [transactionsState.items]
  );

  const transactionStatusOptions = useMemo(
    () => createOptionList(transactionsState.items.map((transaction) => transaction.status)),
    [transactionsState.items]
  );

  const loanStatusOptions = useMemo(
    () => createOptionList(loansState.items.map((loan) => loan.status)),
    [loansState.items]
  );

  const availableLoanTypeOptions = useMemo(() => {
    const mergedTypes = new Set(LOAN_TYPE_OPTIONS);
    loansState.items.forEach((loan) => {
      if (loan.loanTypeName) {
        mergedTypes.add(loan.loanTypeName);
      }
    });

    return Array.from(mergedTypes).sort((left, right) => left.localeCompare(right));
  }, [loansState.items]);

  const filteredTransactions = useMemo(() => {
    const searchValue = normalizeText(transactionFilters.search);

    return transactionsState.items.filter((transaction) => {
      const branchNames = getTransactionBranchNames(transaction, accountDirectory);
      const branchMatches =
        transactionFilters.branch === FILTER_ALL ||
        branchNames.includes(transactionFilters.branch);
      const typeMatches =
        transactionFilters.transactionType === FILTER_ALL ||
        transaction.transactionType === transactionFilters.transactionType;
      const statusMatches =
        transactionFilters.status === FILTER_ALL ||
        transaction.status === transactionFilters.status;
      const dateMatches = matchesDateRange(
        transaction.transactionDate,
        transactionFilters.fromDate,
        transactionFilters.toDate
      );
      const searchMatches =
        !searchValue ||
        [
          getTransactionDisplayId(transaction),
          transaction.transactionType,
          transaction.remarks,
          transaction.fromAccountNumber,
          transaction.toAccountNumber,
          transaction.beneficiaryName,
          transaction.referenceToken,
          branchNames.join(' '),
        ].some((value) => normalizeText(value).includes(searchValue));

      return branchMatches && typeMatches && statusMatches && dateMatches && searchMatches;
    });
  }, [accountDirectory, transactionFilters, transactionsState.items]);

  const filteredAccounts = useMemo(() => {
    const searchValue = normalizeText(accountFilters.search);

    return accountsState.items.filter((account) => {
      const branchMatches =
        accountFilters.branch === FILTER_ALL || account.branchName === accountFilters.branch;
      const typeMatches =
        accountFilters.accountType === FILTER_ALL ||
        account.accountType === accountFilters.accountType;
      const statusMatches =
        accountFilters.status === FILTER_ALL ||
        (accountFilters.status === 'active' ? account.isActive : !account.isActive);
      const closeRequestMatches =
        accountFilters.closeRequest === FILTER_ALL ||
        (accountFilters.closeRequest === 'requested'
          ? account.isCloseRequested
          : !account.isCloseRequested);
      const dateMatches = matchesDateRange(
        account.createdAt,
        accountFilters.fromDate,
        accountFilters.toDate
      );
      const searchMatches =
        !searchValue ||
        [
          account.accountNumber,
          account.branchName,
          account.ifscCode,
          account.nomineeDetails,
          account.accountType,
        ].some((value) => normalizeText(value).includes(searchValue));

      return (
        branchMatches &&
        typeMatches &&
        statusMatches &&
        closeRequestMatches &&
        dateMatches &&
        searchMatches
      );
    });
  }, [accountFilters, accountsState.items]);

  const filteredLoans = useMemo(() => {
    const searchValue = normalizeText(loanFilters.search);

    return loansState.items.filter((loan) => {
      const branchName = accountDirectory.get(loan.accountNumber)?.branchName || '';
      const branchMatches = loanFilters.branch === FILTER_ALL || branchName === loanFilters.branch;
      const loanTypeMatches =
        loanFilters.loanType === FILTER_ALL || loan.loanTypeName === loanFilters.loanType;
      const statusMatches =
        loanFilters.status === FILTER_ALL || loan.status === loanFilters.status;
      const dateMatches = matchesDateRange(
        loan.appliedDate,
        loanFilters.fromDate,
        loanFilters.toDate
      );
      const searchMatches =
        !searchValue ||
        [getLoanDisplayId(loan), loan.loanTypeName, loan.accountNumber, loan.rejectionReason, branchName].some((value) =>
          normalizeText(value).includes(searchValue)
        );

      return branchMatches && loanTypeMatches && statusMatches && dateMatches && searchMatches;
    });
  }, [accountDirectory, loanFilters, loansState.items]);

  const summaryCards = [
    {
      label: 'All Transactions',
      value: formatNumber(transactionsState.totalCount),
      note: `${formatNumber(filteredTransactions.length)} after filters`,
      theme: 'info',
      icon: 'bi-arrow-left-right',
    },
    {
      label: 'All Accounts',
      value: formatNumber(accountsState.totalCount),
      note: `${formatNumber(filteredAccounts.length)} after filters`,
      theme: 'primary',
      icon: 'bi-wallet2',
    },
    {
      label: 'All Loans',
      value: formatNumber(loansState.totalCount),
      note: `${formatNumber(filteredLoans.length)} after filters`,
      theme: 'warning',
      icon: 'bi-bank',
    },
    {
      label: 'Audit Events',
      value: formatNumber(auditState.totalCount || auditState.items.length),
      note: `${formatNumber(auditState.totalPages)} pages`,
      theme: 'success',
      icon: 'bi-shield-check',
    },
  ];

  const transactionTotalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / transactionsState.pageSize)
  );
  const accountTotalPages = Math.max(1, Math.ceil(filteredAccounts.length / accountsState.pageSize));
  const loanTotalPages = Math.max(1, Math.ceil(filteredLoans.length / loansState.pageSize));

  const currentTransactionPage = Math.min(transactionsState.page, transactionTotalPages);
  const currentAccountPage = Math.min(accountsState.page, accountTotalPages);
  const currentLoanPage = Math.min(loansState.page, loanTotalPages);

  const transactionVolumeOnPage = useMemo(
    () => paginateItems(filteredTransactions, currentTransactionPage, transactionsState.pageSize)
      .reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [currentTransactionPage, filteredTransactions, transactionsState.pageSize]
  );
  const accountBalanceOnPage = useMemo(
    () => paginateItems(filteredAccounts, currentAccountPage, accountsState.pageSize)
      .reduce((sum, item) => sum + Number(item.balance || 0), 0),
    [accountsState.pageSize, currentAccountPage, filteredAccounts]
  );
  const loanAmountOnPage = useMemo(
    () => paginateItems(filteredLoans, currentLoanPage, loansState.pageSize)
      .reduce((sum, item) => sum + Number(item.loanAmount || 0), 0),
    [currentLoanPage, filteredLoans, loansState.pageSize]
  );

  const paginatedTransactions = useMemo(
    () => paginateItems(filteredTransactions, currentTransactionPage, transactionsState.pageSize),
    [currentTransactionPage, filteredTransactions, transactionsState.pageSize]
  );

  const paginatedAccounts = useMemo(
    () => paginateItems(filteredAccounts, currentAccountPage, accountsState.pageSize),
    [accountsState.pageSize, currentAccountPage, filteredAccounts]
  );

  const paginatedLoans = useMemo(
    () => paginateItems(filteredLoans, currentLoanPage, loansState.pageSize),
    [currentLoanPage, filteredLoans, loansState.pageSize]
  );

  const handlePageChange = (tabKey, nextPage) => {
    if (nextPage < 1) {
      return;
    }

    if (tabKey === TAB_CONFIG.transactions.key) {
      setTransactionsState((current) => ({
        ...current,
        page: Math.min(nextPage, transactionTotalPages),
      }));
      return;
    }

    if (tabKey === TAB_CONFIG.accounts.key) {
      setAccountsState((current) => ({
        ...current,
        page: Math.min(nextPage, accountTotalPages),
      }));
      return;
    }

    if (tabKey === TAB_CONFIG.loans.key) {
      setLoansState((current) => ({
        ...current,
        page: Math.min(nextPage, loanTotalPages),
      }));
      return;
    }

    setAuditState((current) => ({ ...current, page: nextPage }));
  };

  const applyLast30DaysToTransactions = () => {
    setTransactionFilters((current) => ({
      ...current,
      fromDate: getLast30DaysInputValue(),
      toDate: getCurrentDateInputValue(),
    }));
  };

  const applyLast30DaysToAccounts = () => {
    setAccountFilters((current) => ({
      ...current,
      fromDate: getLast30DaysInputValue(),
      toDate: getCurrentDateInputValue(),
    }));
  };

  const applyLast30DaysToLoans = () => {
    setLoanFilters((current) => ({
      ...current,
      fromDate: getLast30DaysInputValue(),
      toDate: getCurrentDateInputValue(),
    }));
  };
  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3">
          <div>
            <h1 className="fw-bold mb-2 text-dark">Reports &amp; Audit</h1>
            <p className="mb-0 text-secondary fs-5">
              Admin reporting for transactions, accounts, loans, and audit activity.
            </p>
          </div>
        </section>

        <section className="row g-4">
          {summaryCards.map((card) => (
            <div className="col-12 col-sm-6 col-xxl-3" key={card.label}>
              <article className="card border-0 shadow-sm rounded-4 h-100">
                <div className="card-body p-4">
                  <div className="d-flex align-items-start justify-content-between mb-4">
                    <div
                      className={`rounded-4 bg-${card.theme} bg-opacity-10 text-${card.theme} d-inline-flex align-items-center justify-content-center`}
                      style={{ width: '56px', height: '56px' }}
                    >
                      <i className={`bi ${card.icon} fs-3`} />
                    </div>
                    <span className="badge text-bg-light rounded-pill px-3 py-2"></span>
                  </div>
                  <div className="text-secondary fw-medium mb-2">{card.label}</div>
                  <div className="fw-bold text-dark display-6 mb-2">{card.value}</div>
                  <div className="small text-secondary">{card.note}</div>
                </div>
              </article>
            </div>
          ))}
        </section>

        <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="card-header bg-white border-bottom-0 px-0 pt-0">
            <ul className="nav nav-tabs nav-fill border-0" role="tablist">
              {Object.values(TAB_CONFIG).map((tab) => (
                <li className="nav-item" role="presentation" key={tab.key}>
                  <button
                    type="button"
                    className={`nav-link rounded-0 py-3 fw-semibold ${
                      activeTab === tab.key
                        ? 'active text-info border-info border-0 border-bottom border-2'
                        : 'text-secondary border-0'
                    }`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-body p-4">
            {activeTab === TAB_CONFIG.transactions.key ? (
              <div className="d-grid gap-4">
                <div className="row g-3">
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Transaction Volume On Page</div>
                      <div className="fw-bold text-dark fs-2">{formatCurrency(transactionVolumeOnPage)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Completed Transactions On Page</div>
                      <div className="fw-bold text-dark fs-2">
                        {formatNumber(
                          paginatedTransactions.filter((item) => item.status === 'Completed').length
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Filtered Transactions</div>
                      <div className="fw-bold text-dark fs-2">{formatNumber(filteredTransactions.length)}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-4 border bg-white p-3 p-lg-4">
                  <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1 text-dark">Transaction Filters</h2>
                      <p className="mb-0 text-secondary">
                        Filter by branch, transaction range, type, status, or account reference.
                      </p>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-outline-primary"
                        onClick={applyLast30DaysToTransactions}
                      >
                        Last 30 Days
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => setTransactionFilters(createTransactionFilters())}
                      >
                        Clear Filters
                      </button>
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Branch</label>
                      <select
                        className="form-select"
                        value={transactionFilters.branch}
                        onChange={(event) =>
                          setTransactionFilters((current) => ({
                            ...current,
                            branch: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Branches</option>
                        {branchOptions.map((branch) => (
                          <option value={branch} key={branch}>
                            {branch}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Transaction Type</label>
                      <select
                        className="form-select"
                        value={transactionFilters.transactionType}
                        onChange={(event) =>
                          setTransactionFilters((current) => ({
                            ...current,
                            transactionType: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Types</option>
                        {transactionTypeOptions.map((type) => (
                          <option value={type} key={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Status</label>
                      <select
                        className="form-select"
                        value={transactionFilters.status}
                        onChange={(event) =>
                          setTransactionFilters((current) => ({
                            ...current,
                            status: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Statuses</option>
                        {transactionStatusOptions.map((status) => (
                          <option value={status} key={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">From Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={transactionFilters.fromDate}
                        onChange={(event) =>
                          setTransactionFilters((current) => ({
                            ...current,
                            fromDate: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">To Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={transactionFilters.toDate}
                        onChange={(event) =>
                          setTransactionFilters((current) => ({
                            ...current,
                            toDate: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-12 col-xl-2">
                      <label className="form-label text-secondary">Search</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Account, remarks, token"
                        value={transactionFilters.search}
                        onChange={(event) =>
                          setTransactionFilters((current) => ({
                            ...current,
                            search: event.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                {transactionsState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0 mb-0">
                    {transactionsState.errorMessage}
                  </div>
                ) : transactionsState.isLoading ? (
                  <div className="d-flex justify-content-center py-5">
                    <div className="spinner-border text-primary" role="status" />
                  </div>
                ) : (
                  <>
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-medium text-secondary">Transaction</th>
                            <th className="py-3 fw-medium text-secondary">Amount</th>
                            <th className="py-3 fw-medium text-secondary">Status</th>
                            <th className="py-3 fw-medium text-secondary">Routing</th>
                            <th className="py-3 fw-medium text-secondary">Date</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedTransactions.length ? (
                            paginatedTransactions.map((transaction) => {
                              const branchNames = getTransactionBranchNames(
                                transaction,
                                accountDirectory
                              );

                              return (
                                <tr key={transaction.transactionId}>
                                  <td className="py-3">
                                    <div className="fw-semibold text-dark">{formatTransactionTypeLabel(transaction.transactionType)}</div>
                                    {getTransactionDisplayId(transaction) ? (
                                      <div className="small text-secondary">
                                        {getTransactionDisplayId(transaction)}
                                      </div>
                                    ) : null}
                                    <div className="small text-secondary">
                                      {transaction.remarks || 'No remarks'}
                                    </div>
                                  </td>
                                  <td className="py-3 fw-semibold text-dark">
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
                                    {getTransactionFlowEntries(transaction).map((entry) => (
                                      <div key={`${transaction.transactionId}-${entry.label}`}>
                                        {entry.label}: {entry.value}
                                      </div>
                                    ))}
                                    {branchNames.length ? (
                                      <div className="small text-secondary pt-1">
                                        Branch: {branchNames.join(' / ')}
                                      </div>
                                    ) : null}
                                  </td>
                                  <td className="py-3 text-dark">
                                    {formatDateTime(transaction.transactionDate)}
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan="5" className="py-5 text-center text-secondary">
                                No transactions matched the selected filters.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                      <div className="text-secondary fs-5">
                        Page {currentTransactionPage} of {transactionTotalPages} | Filtered Transactions:{' '}
                        {filteredTransactions.length}
                      </div>
                      <div className="btn-group" role="group" aria-label="Transaction pagination">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            handlePageChange(TAB_CONFIG.transactions.key, currentTransactionPage - 1)
                          }
                          disabled={currentTransactionPage <= 1}
                        >
                          Previous
                        </button>
                        <button type="button" className="btn btn-outline-secondary" disabled>
                          {currentTransactionPage}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            handlePageChange(TAB_CONFIG.transactions.key, currentTransactionPage + 1)
                          }
                          disabled={currentTransactionPage >= transactionTotalPages}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : null}

            {activeTab === TAB_CONFIG.accounts.key ? (
              <div className="d-grid gap-4">
                <div className="row g-3">
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Balance On Page</div>
                      <div className="fw-bold text-dark fs-2">{formatCurrency(accountBalanceOnPage)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Active Accounts On Page</div>
                      <div className="fw-bold text-dark fs-2">
                        {formatNumber(paginatedAccounts.filter((item) => item.isActive).length)}
                      </div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Filtered Accounts</div>
                      <div className="fw-bold text-dark fs-2">{formatNumber(filteredAccounts.length)}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-4 border bg-white p-3 p-lg-4">
                  <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1 text-dark">Account Filters</h2>
                      <p className="mb-0 text-secondary">
                        Narrow accounts by branch, account type, status, close requests, and created range.
                      </p>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-outline-primary"
                        onClick={applyLast30DaysToAccounts}
                      >
                        Last 30 Days
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => setAccountFilters(createAccountFilters())}
                      >
                        Clear Filters
                      </button>
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Branch</label>
                      <select
                        className="form-select"
                        value={accountFilters.branch}
                        onChange={(event) =>
                          setAccountFilters((current) => ({
                            ...current,
                            branch: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Branches</option>
                        {branchOptions.map((branch) => (
                          <option value={branch} key={branch}>
                            {branch}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Account Type</label>
                      <select
                        className="form-select"
                        value={accountFilters.accountType}
                        onChange={(event) =>
                          setAccountFilters((current) => ({
                            ...current,
                            accountType: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Types</option>
                        {accountTypeOptions.map((accountType) => (
                          <option value={accountType} key={accountType}>
                            {accountType}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Status</label>
                      <select
                        className="form-select"
                        value={accountFilters.status}
                        onChange={(event) =>
                          setAccountFilters((current) => ({
                            ...current,
                            status: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Close Request</label>
                      <select
                        className="form-select"
                        value={accountFilters.closeRequest}
                        onChange={(event) =>
                          setAccountFilters((current) => ({
                            ...current,
                            closeRequest: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Accounts</option>
                        <option value="requested">Close Requested</option>
                        <option value="open">No Close Request</option>
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">From Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={accountFilters.fromDate}
                        onChange={(event) =>
                          setAccountFilters((current) => ({
                            ...current,
                            fromDate: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">To Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={accountFilters.toDate}
                        onChange={(event) =>
                          setAccountFilters((current) => ({
                            ...current,
                            toDate: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label text-secondary">Search</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Account number, IFSC, nominee, branch"
                        value={accountFilters.search}
                        onChange={(event) =>
                          setAccountFilters((current) => ({
                            ...current,
                            search: event.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                {accountsState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0 mb-0">
                    {accountsState.errorMessage}
                  </div>
                ) : accountsState.isLoading ? (
                  <div className="d-flex justify-content-center py-5">
                    <div className="spinner-border text-primary" role="status" />
                  </div>
                ) : (
                  <>
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-medium text-secondary">Account</th>
                            <th className="py-3 fw-medium text-secondary">Branch</th>
                            <th className="py-3 fw-medium text-secondary text-end">Balance</th>
                            <th className="py-3 fw-medium text-secondary text-end">Available</th>
                            <th className="py-3 fw-medium text-secondary text-end">Blocked</th>
                            <th className="py-3 fw-medium text-secondary">Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedAccounts.length ? (
                            paginatedAccounts.map((account) => (
                              <tr key={account.accountId}>
                                <td className="py-3">
                                  <div className="fw-semibold text-dark">{account.accountNumber}</div>
                                  <div className="small text-secondary">{account.accountType}</div>
                                  <div className="small text-secondary">
                                    Created: {formatDateTime(account.createdAt)}
                                  </div>
                                </td>
                                <td className="py-3 text-dark">
                                  <div>{account.branchName}</div>
                                  <div className="small text-secondary">{account.ifscCode}</div>
                                </td>
                                <td className="py-3 text-end fw-semibold text-dark">
                                  {formatCurrency(account.balance)}
                                </td>
                                <td className="py-3 text-end text-dark">
                                  {formatCurrency(account.availableBalance)}
                                </td>
                                <td className="py-3 text-end text-dark">
                                  {formatCurrency(account.blockedBalance)}
                                </td>
                                <td className="py-3">
                                  <span
                                    className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(
                                      account.isActive ? 'Active' : 'Inactive'
                                    )}`}
                                  >
                                    {account.isActive ? 'Active' : 'Inactive'}
                                  </span>
                                  {account.isCloseRequested ? (
                                    <div className="small text-warning pt-2">
                                      Close requested{' '}
                                      {formatDateTime(account.closeRequestedDate, 'recently')}
                                    </div>
                                  ) : null}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="6" className="py-5 text-center text-secondary">
                                No accounts matched the selected filters.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                      <div className="text-secondary fs-5">
                        Page {currentAccountPage} of {accountTotalPages} | Filtered Accounts:{' '}
                        {filteredAccounts.length}
                      </div>
                      <div className="btn-group" role="group" aria-label="Account pagination">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            handlePageChange(TAB_CONFIG.accounts.key, currentAccountPage - 1)
                          }
                          disabled={currentAccountPage <= 1}
                        >
                          Previous
                        </button>
                        <button type="button" className="btn btn-outline-secondary" disabled>
                          {currentAccountPage}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            handlePageChange(TAB_CONFIG.accounts.key, currentAccountPage + 1)
                          }
                          disabled={currentAccountPage >= accountTotalPages}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : null}

            {activeTab === TAB_CONFIG.loans.key ? (
              <div className="d-grid gap-4">
                <div className="row g-3">
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Loan Amount On Page</div>
                      <div className="fw-bold text-dark fs-2">{formatCurrency(loanAmountOnPage)}</div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Pending Loans On Page</div>
                      <div className="fw-bold text-dark fs-2">
                        {formatNumber(paginatedLoans.filter((item) => item.status === 'Pending').length)}
                      </div>
                    </div>
                  </div>
                  <div className="col-12 col-md-4">
                    <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                      <div className="small text-secondary mb-1">Filtered Loans</div>
                      <div className="fw-bold text-dark fs-2">{formatNumber(filteredLoans.length)}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-4 border bg-white p-3 p-lg-4">
                  <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1 text-dark">Loan Filters</h2>
                      <p className="mb-0 text-secondary">
                        Filter loans by branch, loan type, status, account number, and application range.
                      </p>
                    </div>
                    <div className="d-flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="btn btn-outline-primary"
                        onClick={applyLast30DaysToLoans}
                      >
                        Last 30 Days
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary"
                        onClick={() => setLoanFilters(createLoanFilters())}
                      >
                        Clear Filters
                      </button>
                    </div>
                  </div>

                  <div className="row g-3">
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Branch</label>
                      <select
                        className="form-select"
                        value={loanFilters.branch}
                        onChange={(event) =>
                          setLoanFilters((current) => ({
                            ...current,
                            branch: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Branches</option>
                        {branchOptions.map((branch) => (
                          <option value={branch} key={branch}>
                            {branch}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Loan Type</label>
                      <select
                        className="form-select"
                        value={loanFilters.loanType}
                        onChange={(event) =>
                          setLoanFilters((current) => ({
                            ...current,
                            loanType: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Loan Types</option>
                        {availableLoanTypeOptions.map((loanType) => (
                          <option value={loanType} key={loanType}>
                            {loanType}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Status</label>
                      <select
                        className="form-select"
                        value={loanFilters.status}
                        onChange={(event) =>
                          setLoanFilters((current) => ({
                            ...current,
                            status: event.target.value,
                          }))
                        }
                      >
                        <option value={FILTER_ALL}>All Statuses</option>
                        {loanStatusOptions.map((status) => (
                          <option value={status} key={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">From Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={loanFilters.fromDate}
                        onChange={(event) =>
                          setLoanFilters((current) => ({
                            ...current,
                            fromDate: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">To Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={loanFilters.toDate}
                        onChange={(event) =>
                          setLoanFilters((current) => ({
                            ...current,
                            toDate: event.target.value,
                          }))
                        }
                      />
                    </div>
                    <div className="col-12 col-xl-2">
                      <label className="form-label text-secondary">Search</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Loan type, account, branch"
                        value={loanFilters.search}
                        onChange={(event) =>
                          setLoanFilters((current) => ({
                            ...current,
                            search: event.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                </div>

                {loansState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0 mb-0">{loansState.errorMessage}</div>
                ) : loansState.isLoading ? (
                  <div className="d-flex justify-content-center py-5">
                    <div className="spinner-border text-primary" role="status" />
                  </div>
                ) : (
                  <>
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light">
                          <tr>
                            <th className="py-3 fw-medium text-secondary">Loan</th>
                            <th className="py-3 fw-medium text-secondary">Account</th>
                            <th className="py-3 fw-medium text-secondary text-end">Amount</th>
                            <th className="py-3 fw-medium text-secondary text-end">EMI</th>
                            <th className="py-3 fw-medium text-secondary">Status</th>
                            <th className="py-3 fw-medium text-secondary">Timeline</th>
                          </tr>
                        </thead>
                        <tbody>
                          {paginatedLoans.length ? (
                            paginatedLoans.map((loan) => {
                              const branchName =
                                accountDirectory.get(loan.accountNumber)?.branchName || 'N/A';
                              const ifscCode = accountDirectory.get(loan.accountNumber)?.ifscCode;

                              return (
                                <tr key={loan.loanId}>
                                  <td className="py-3">
                                    <div className="fw-semibold text-dark">{loan.loanTypeName}</div>
                                    {getLoanDisplayId(loan) ? (
                                      <div className="small text-secondary">{getLoanDisplayId(loan)}</div>
                                    ) : null}
                                    <div className="small text-secondary">
                                      {loan.tenureMonths} months at {loan.interestRate}%
                                    </div>
                                  </td>
                                  <td className="py-3 text-dark">
                                    <div>{loan.accountNumber}</div>
                                    <div className="small text-secondary">{branchName}</div>
                                    {ifscCode ? (
                                      <div className="small text-secondary">{ifscCode}</div>
                                    ) : null}
                                  </td>
                                  <td className="py-3 text-end fw-semibold text-dark">
                                    {formatCurrency(loan.loanAmount)}
                                  </td>
                                  <td className="py-3 text-end text-dark">{formatCurrency(loan.emi)}</td>
                                  <td className="py-3">
                                    <span
                                      className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(
                                        loan.status
                                      )}`}
                                    >
                                      {loan.status}
                                    </span>
                                    {loan.rejectionReason ? (
                                      <div className="small text-danger pt-2">{loan.rejectionReason}</div>
                                    ) : null}
                                  </td>
                                  <td className="py-3 text-dark">
                                    <div>Applied: {formatDateTime(loan.appliedDate)}</div>
                                    <div>Approved: {formatDateTime(loan.approvedDate)}</div>
                                    <div>Disbursed: {formatDateTime(loan.disbursedDate)}</div>
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan="6" className="py-5 text-center text-secondary">
                                No loans matched the selected filters.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                      <div className="text-secondary fs-5">
                        Page {currentLoanPage} of {loanTotalPages} | Filtered Loans: {filteredLoans.length}
                      </div>
                      <div className="btn-group" role="group" aria-label="Loan pagination">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => handlePageChange(TAB_CONFIG.loans.key, currentLoanPage - 1)}
                          disabled={currentLoanPage <= 1}
                        >
                          Previous
                        </button>
                        <button type="button" className="btn btn-outline-secondary" disabled>
                          {currentLoanPage}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => handlePageChange(TAB_CONFIG.loans.key, currentLoanPage + 1)}
                          disabled={currentLoanPage >= loanTotalPages}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : null}

          </div>
        </section>

        <section>
          <article className="bg-white rounded-4 shadow-sm border p-4">
            <h2 className="fw-bold mb-4 text-dark">Recent Activity Audit Log</h2>

            {auditState.errorMessage ? (
              <div className="alert alert-danger rounded-4 border-0 mb-0">{auditState.errorMessage}</div>
            ) : auditState.isLoading ? (
              <div className="d-flex justify-content-center py-5">
                <div className="spinner-border text-primary" role="status" />
              </div>
            ) : (
              <div className="d-grid gap-3">
                {auditState.items.map((item) => (
                  <div
                    key={item.auditLogId}
                    className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between rounded-4 border px-3 px-lg-4 py-3"
                  >
                    <div className="d-flex align-items-start gap-3">
                      <i className={`bi bi-circle-fill text-${getActionTone(item.action)} small mt-1`} />
                      <div>
                        <div className="fw-medium text-dark fs-6">
                          {item.action} {item.entityName}
                        </div>
                        {getAuditDisplayId(item) ? (
                          <div className="small text-secondary">{getAuditDisplayId(item)}</div>
                        ) : null}
                        <div className="text-dark">{item.description}</div>
                        <div className="text-secondary">By: {item.userFullName}</div>
                      </div>
                    </div>
                    <div className="pt-2 pt-lg-0 text-secondary text-lg-end" style={{ minWidth: '120px' }}>
                      {formatRelativeTime(item.timestamp)}
                    </div>
                  </div>
                ))}

                <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                  <div className="text-secondary fs-5">
                    Page {auditState.page} of {auditState.totalPages}
                  </div>
                  <div className="btn-group" role="group" aria-label="Audit pagination">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => handlePageChange('audit', auditState.page - 1)}
                      disabled={!auditState.hasPreviousPage}
                    >
                      Previous
                    </button>
                    <button type="button" className="btn btn-outline-secondary" disabled>
                      {auditState.page}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() => handlePageChange('audit', auditState.page + 1)}
                      disabled={!auditState.hasNextPage}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            )}
          </article>
        </section>
      </div>

    </AppShellLayout>
  );
}

export default AdminReportsAuditPage;
