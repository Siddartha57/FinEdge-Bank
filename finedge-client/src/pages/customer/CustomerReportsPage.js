import { useEffect, useMemo, useState } from 'react';

import TransactionReceiptModal, {
  downloadTransactionReceiptPdf,
  getTransactionStatusBadgeClass,
} from 'components/common/TransactionReceiptModal';
import AppShellLayout from 'layouts/AppShellLayout';
import { customerAccountService } from 'services/customerAccountService';
import { customerTransactionService } from 'services/customerTransactionService';
import { reportService } from 'services/reportService';
import { filterVisibleAccounts } from 'utils/accountVisibility';
import { formatCurrency, formatNumber } from 'utils/formatters';
import { getTransactionDisplayId } from 'utils/referenceIds';
import {
  formatTransactionTypeLabel,
  getTransactionFlowEntries,
} from 'utils/transactionDisplay';

const DEFAULT_PAGE_SIZE = 10;
const RECEIPT_HISTORY_PAGE_SIZE = 100;
const MAX_RECEIPT_HISTORY_LOOKUP_PAGES = 10;
const PERIOD_OPTIONS = [
  { value: 'last10', label: 'Last 10 Transactions' },
  { value: 'last30days', label: 'Last 30 Days' },
  { value: 'custom', label: 'Custom Range' },
];

const INITIAL_FILTERS = {
  accountId: '',
  period: 'last10',
  fromDate: '',
  toDate: '',
};

const createStatementState = () => ({
  isLoading: false,
  isDownloading: false,
  isEmailing: false,
  errorMessage: '',
  report: null,
  summary: null,
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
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

const normalizeText = (value = '') => String(value || '').trim().toLowerCase();

const getReceiptLookupKey = (transaction = {}) =>
  [
    getTransactionDisplayId(transaction),
    transaction.transactionId,
    transaction.transactionDate,
    transaction.transactionType,
    transaction.amount,
    transaction.remarks,
  ]
    .map((value) => String(value || '').trim())
    .join('|');

const getExpectedReceiptFlowCount = (transaction = {}) => {
  const type = normalizeText(transaction.transactionType);

  if (
    type === 'selftransfer' ||
    type === 'accounttransfer' ||
    type === 'beneficiarytransfer'
  ) {
    return 2;
  }

  return 1;
};

const seedStatementReceiptTransaction = (transaction = {}, accountNumber = '') => {
  if (!accountNumber) {
    return transaction;
  }

  const type = normalizeText(transaction.transactionType);
  const shouldAssignDebitAccount =
    type === 'selftransfer' ||
    type === 'accounttransfer' ||
    type === 'beneficiarytransfer' ||
    type === 'loanrepayment' ||
    type === 'withdrawal' ||
    type === 'withdrawalrequest' ||
    (!transaction.isCredit && type !== 'deposit' && type !== 'loandisbursement');
  const shouldAssignCreditAccount =
    type === 'deposit' || type === 'loandisbursement' || Boolean(transaction.isCredit);

  return {
    ...transaction,
    fromAccountNumber:
      transaction.fromAccountNumber || (shouldAssignDebitAccount ? accountNumber : ''),
    toAccountNumber:
      transaction.toAccountNumber || (shouldAssignCreditAccount ? accountNumber : ''),
  };
};

const isReceiptMissingDetails = (transaction = {}) => {
  const referenceId = getTransactionDisplayId(transaction);
  const flowEntries = getTransactionFlowEntries(transaction).filter(
    (entry) => entry.value && entry.value !== 'N/A'
  );

  return (
    !referenceId || flowEntries.length < getExpectedReceiptFlowCount(transaction)
  );
};

const matchesStatementTransaction = (candidate = {}, statementTransaction = {}) => {
  const candidateDisplayId = getTransactionDisplayId(candidate);
  const statementDisplayId = getTransactionDisplayId(statementTransaction);

  if (candidateDisplayId && statementDisplayId && candidateDisplayId === statementDisplayId) {
    return true;
  }

  if (
    candidate.transactionId &&
    statementTransaction.transactionId &&
    String(candidate.transactionId) === String(statementTransaction.transactionId)
  ) {
    return true;
  }

  const candidateTime = new Date(candidate.transactionDate).getTime();
  const statementTime = new Date(statementTransaction.transactionDate).getTime();
  const statementRemarks = normalizeText(statementTransaction.remarks);
  const candidateRemarks = normalizeText(candidate.remarks);

  return (
    normalizeText(candidate.transactionType) ===
      normalizeText(statementTransaction.transactionType) &&
    Number(candidate.amount || 0) === Number(statementTransaction.amount || 0) &&
    (!statementRemarks || statementRemarks === candidateRemarks) &&
    Number.isFinite(candidateTime) &&
    Number.isFinite(statementTime) &&
    Math.abs(candidateTime - statementTime) <= 60000
  );
};

const isStatementEligibleAccount = (account) =>
  Boolean(account?.isActive) && !Boolean(account?.isCloseRequested) && !Boolean(account?.closeRequestedDate);

const PaginationControls = ({
  page,
  totalPages,
  hasPreviousPage,
  hasNextPage,
  onPrevious,
  onNext,
}) => (
  <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pt-4">
    <div className="text-secondary fs-5">
      Page {page} of {totalPages}
    </div>
    <div className="btn-group" role="group">
      <button
        type="button"
        className="btn btn-outline-secondary"
        onClick={onPrevious}
        disabled={!hasPreviousPage}
      >
        Previous
      </button>
      <button type="button" className="btn btn-outline-secondary" disabled>
        {page}
      </button>
      <button
        type="button"
        className="btn btn-outline-secondary"
        onClick={onNext}
        disabled={!hasNextPage}
      >
        Next
      </button>
    </div>
  </div>
);

function CustomerReportsPage() {
  const [flashMessage, setFlashMessage] = useState({ type: '', text: '' });
  const [accountsState, setAccountsState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [statementState, setStatementState] = useState(createStatementState);
  const [transactionReceiptState, setTransactionReceiptState] = useState({
    isOpen: false,
    transaction: null,
    lookupKey: '',
  });

  useEffect(() => {
    let isMounted = true;

    const loadAccounts = async () => {
      setAccountsState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await customerAccountService.getMyAccounts({ page: 1, pageSize: 100 });

        if (!isMounted) {
          return;
        }

        const items = filterVisibleAccounts(response.items || []).filter(isStatementEligibleAccount);
        setAccountsState({
          isLoading: false,
          errorMessage: '',
          items,
        });

        setFilters((current) => ({
          ...current,
          accountId: current.accountId || String(items[0]?.accountId || ''),
        }));
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setAccountsState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load your accounts.',
          items: [],
        });
      }
    };

    loadAccounts();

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

  const activeAccount = useMemo(
    () => accountsState.items.find((account) => account.accountId === Number(filters.accountId)) || null,
    [accountsState.items, filters.accountId]
  );

  const buildReportParams = (page = statementState.page) => ({
    accountId: Number(filters.accountId),
    period: filters.period,
    fromDate: filters.period === 'custom' ? filters.fromDate : undefined,
    toDate: filters.period === 'custom' ? filters.toDate : undefined,
    page,
    pageSize: statementState.pageSize,
  });

  const loadStatement = async ({ page } = {}) => {
    const accountId = Number(filters.accountId);

    if (!accountId) {
      setStatementState((current) => ({
        ...current,
        errorMessage: 'Select an account to load the statement.',
      }));
      return;
    }

    if (filters.period === 'custom' && (!filters.fromDate || !filters.toDate)) {
      setStatementState((current) => ({
        ...current,
        errorMessage: 'Select both from and to dates for the custom range.',
      }));
      return;
    }

    setStatementState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
      page: page ?? current.page,
    }));

    try {
      const targetPage = page ?? statementState.page;
      const [report, summary] = await Promise.all([
        reportService.getCustomerAccountStatement(buildReportParams(targetPage)),
        reportService.getCustomerTransactionSummary({ accountId }),
      ]);

      setStatementState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: '',
        report,
        summary,
        page: targetPage,
      }));
    } catch (error) {
      setStatementState((current) => ({
        ...current,
        isLoading: false,
        errorMessage: error.message || 'Unable to load the statement.',
        report: null,
        summary: null,
      }));
    }
  };

  const handleGenerate = async (event) => {
    event.preventDefault();
    await loadStatement({ page: 1 });
  };

  const handleDownload = async () => {
    setStatementState((current) => ({
      ...current,
      isDownloading: true,
      errorMessage: '',
    }));

    try {
      const blob = await reportService.downloadCustomerStatement(buildReportParams(1));
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      const filePeriod = filters.period === 'custom' ? 'custom-range' : filters.period;

      link.href = downloadUrl;
      link.download = `${activeAccount?.accountNumber || 'account'}-${filePeriod}-statement.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(downloadUrl);

      setFlashMessage({
        type: 'success',
        text: 'Statement download started successfully.',
      });
    } catch (error) {
      setStatementState((current) => ({
        ...current,
        errorMessage: error.message || 'Unable to download the statement.',
      }));
    } finally {
      setStatementState((current) => ({
        ...current,
        isDownloading: false,
      }));
    }
  };

  const handleEmail = async () => {
    setStatementState((current) => ({
      ...current,
      isEmailing: true,
      errorMessage: '',
    }));

    try {
      const response = await reportService.emailCustomerStatement(buildReportParams(1));

      setFlashMessage({
        type: 'success',
        text: response?.message || 'Statement email request submitted successfully.',
      });
    } catch (error) {
      setStatementState((current) => ({
        ...current,
        errorMessage: error.message || 'Unable to send the statement by email.',
      }));
    } finally {
      setStatementState((current) => ({
        ...current,
        isEmailing: false,
      }));
    }
  };

  const transactions = useMemo(
    () => statementState.report?.transactions?.items || [],
    [statementState.report]
  );

  const transactionMeta = useMemo(
    () => statementState.report?.transactions || {},
    [statementState.report]
  );

  const creditAmountOnPage = useMemo(
    () =>
      transactions
        .filter((item) => item.isCredit)
        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [transactions]
  );

  const debitAmountOnPage = useMemo(
    () =>
      transactions
        .filter((item) => !item.isCredit)
        .reduce((sum, item) => sum + Number(item.amount || 0), 0),
    [transactions]
  );

  const hydrateStatementReceiptTransaction = async (transaction, lookupKey) => {
    let page = 1;
    let totalPages = 1;

    while (page <= totalPages && page <= MAX_RECEIPT_HISTORY_LOOKUP_PAGES) {
      const response = await customerTransactionService.getTransactionHistory({
        page,
        pageSize: RECEIPT_HISTORY_PAGE_SIZE,
      });
      const match = (response.items || []).find((item) =>
        matchesStatementTransaction(item, transaction)
      );

      if (match) {
        setTransactionReceiptState((current) => {
          if (!current.isOpen || current.lookupKey !== lookupKey) {
            return current;
          }

          return {
            ...current,
            transaction: {
              ...current.transaction,
              ...match,
            },
          };
        });
        return;
      }

      totalPages = Math.min(
        response.totalPages || 1,
        MAX_RECEIPT_HISTORY_LOOKUP_PAGES
      );
      page += 1;
    }
  };

  const openTransactionReceipt = (transaction) => {
    const seededTransaction = seedStatementReceiptTransaction(
      transaction,
      activeAccount?.accountNumber || statementState.report?.accountNumber || ''
    );
    const lookupKey = getReceiptLookupKey(seededTransaction);

    setTransactionReceiptState({
      isOpen: true,
      transaction: seededTransaction,
      lookupKey,
    });

    if (!isReceiptMissingDetails(seededTransaction)) {
      return;
    }

    void hydrateStatementReceiptTransaction(seededTransaction, lookupKey).catch(() => {
      // Leave the seeded receipt visible if we cannot fetch the richer transaction feed.
    });
  };

  const closeTransactionReceipt = () => {
    setTransactionReceiptState({
      isOpen: false,
      transaction: null,
      lookupKey: '',
    });
  };

  const handleDownloadTransactionReceipt = async () => {
    await downloadTransactionReceiptPdf(transactionReceiptState.transaction);
  };

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <h1 className="fw-bold mb-2 text-dark">Statements & Reports</h1>
          <p className="mb-0 text-secondary fs-5">
            Generate account statements, review transaction summaries, download PDFs, and send statements to your registered email.
          </p>
        </section>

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

        <section className="card border-0 shadow-sm rounded-4">
          <div className="card-body p-4">
            <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
              <div>
                <h2 className="h4 fw-bold text-dark mb-1">Account Statement</h2>
                <p className="mb-0 text-secondary">
                  Choose an account and statement period to review your recent transaction report.
                </p>
              </div>
              <div className="d-flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary rounded-4 px-4"
                  onClick={handleEmail}
                  disabled={!statementState.report || statementState.isEmailing}
                >
                  {statementState.isEmailing ? 'Sending...' : 'Email Statement'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary rounded-4 px-4"
                  onClick={handleDownload}
                  disabled={!statementState.report || statementState.isDownloading}
                >
                  {statementState.isDownloading ? 'Downloading...' : 'Download Statement'}
                </button>
              </div>
            </div>

            <form className="row g-3" onSubmit={handleGenerate}>
              <div className="col-12 col-lg-4">
                <label className="form-label text-secondary">Account</label>
                <select
                  className="form-select form-select-lg rounded-4"
                  value={filters.accountId}
                  onChange={(event) =>
                    setFilters((current) => ({
                      ...current,
                      accountId: event.target.value,
                    }))
                  }
                  disabled={accountsState.isLoading}
                >
                  <option value="">Select account</option>
                  {accountsState.items.map((account) => (
                    <option value={account.accountId} key={account.accountId}>
                      {account.accountNumber} | {account.accountType}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-lg-4">
                <label className="form-label text-secondary">Period</label>
                <select
                  className="form-select form-select-lg rounded-4"
                  value={filters.period}
                  onChange={(event) =>
                    setFilters((current) => ({
                      ...current,
                      period: event.target.value,
                    }))
                  }
                >
                  {PERIOD_OPTIONS.map((option) => (
                    <option value={option.value} key={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="col-12 col-lg-4 d-flex align-items-end">
                <button type="submit" className="btn btn-info text-white w-100 rounded-4 py-3 fw-semibold">
                  Generate Statement
                </button>
              </div>

              {filters.period === 'custom' ? (
                <>
                  <div className="col-12 col-lg-6">
                    <label className="form-label text-secondary">From Date</label>
                    <input
                      type="date"
                      className="form-control form-control-lg rounded-4"
                      value={filters.fromDate}
                      onChange={(event) =>
                        setFilters((current) => ({
                          ...current,
                          fromDate: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="col-12 col-lg-6">
                    <label className="form-label text-secondary">To Date</label>
                    <input
                      type="date"
                      className="form-control form-control-lg rounded-4"
                      value={filters.toDate}
                      onChange={(event) =>
                        setFilters((current) => ({
                          ...current,
                          toDate: event.target.value,
                        }))
                      }
                    />
                  </div>
                </>
              ) : null}
            </form>

            {statementState.errorMessage ? (
              <div className="alert alert-danger rounded-4 border-0 mt-4 mb-0">
                {statementState.errorMessage}
              </div>
            ) : null}
          </div>
        </section>

        {statementState.isLoading ? (
          <div className="d-flex justify-content-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : null}

        {statementState.report ? (
          <>
            <section className="row g-4">
              <div className="col-12 col-md-6 col-xl-3">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <div className="small text-secondary mb-1">Current Balance</div>
                    <div className="fw-bold text-dark fs-2">
                      {formatCurrency(statementState.report.currentBalance)}
                    </div>
                  </div>
                </article>
              </div>
              <div className="col-12 col-md-6 col-xl-3">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <div className="small text-secondary mb-1">Credits On Page</div>
                    <div className="fw-bold text-success fs-2">{formatCurrency(creditAmountOnPage)}</div>
                  </div>
                </article>
              </div>
              <div className="col-12 col-md-6 col-xl-3">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <div className="small text-secondary mb-1">Debits On Page</div>
                    <div className="fw-bold text-danger fs-2">{formatCurrency(debitAmountOnPage)}</div>
                  </div>
                </article>
              </div>
              <div className="col-12 col-md-6 col-xl-3">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <div className="small text-secondary mb-1">Transactions In View</div>
                    <div className="fw-bold text-dark fs-2">
                      {formatNumber(transactionMeta.totalCount || transactions.length)}
                    </div>
                  </div>
                </article>
              </div>
            </section>

            <section className="row g-4">
              <div className="col-12 col-xl-7">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <h2 className="h4 fw-bold text-dark mb-3">Statement Profile</h2>
                    <div className="row g-3">
                      <div className="col-md-6">
                        <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                          <div className="small text-secondary mb-1">Customer Name</div>
                          <div className="fw-semibold text-dark">
                            {statementState.report.customerName || 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                          <div className="small text-secondary mb-1">Customer Email</div>
                          <div className="fw-semibold text-dark">
                            {statementState.report.customerEmail || 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                          <div className="small text-secondary mb-1">Account Number</div>
                          <div className="fw-semibold text-dark">{statementState.report.accountNumber}</div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                          <div className="small text-secondary mb-1">Statement Period</div>
                          <div className="fw-semibold text-dark">
                            {statementState.report.statementPeriod}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                          <div className="small text-secondary mb-1">Branch</div>
                          <div className="fw-semibold text-dark">
                            {statementState.report.branchName || 'N/A'}
                          </div>
                          <div className="small text-secondary pt-1">
                            {statementState.report.branchAddress || 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                          <div className="small text-secondary mb-1">IFSC Code</div>
                          <div className="fw-semibold text-dark">
                            {statementState.report.ifscCode || 'N/A'}
                          </div>
                          <div className="small text-secondary pt-1">
                            Generated {formatDateTime(statementState.report.generatedAt)}
                          </div>
                        </div>
                      </div>
                      <div className="col-12">
                        <div className="rounded-4 border bg-body-tertiary p-3">
                          <div className="small text-secondary mb-1">Customer Address</div>
                          <div className="fw-semibold text-dark">
                            {statementState.report.customerAddress || 'N/A'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </article>
              </div>

              <div className="col-12 col-xl-5">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <h2 className="h4 fw-bold text-dark mb-3">Transaction Summary</h2>
                    {statementState.summary ? (
                      <div className="row g-3">
                        <div className="col-6">
                          <div className="rounded-4 border p-3 h-100">
                            <div className="small text-secondary mb-1">Deposits</div>
                            <div className="fw-bold text-dark fs-4">
                              {formatCurrency(statementState.summary.totalDeposits)}
                            </div>
                            <div className="small text-secondary">
                              {formatNumber(statementState.summary.depositCount)} transactions
                            </div>
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="rounded-4 border p-3 h-100">
                            <div className="small text-secondary mb-1">Withdrawals</div>
                            <div className="fw-bold text-dark fs-4">
                              {formatCurrency(statementState.summary.totalWithdrawals)}
                            </div>
                            <div className="small text-secondary">
                              {formatNumber(statementState.summary.withdrawalCount)} transactions
                            </div>
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="rounded-4 border p-3 h-100">
                            <div className="small text-secondary mb-1">Transfers</div>
                            <div className="fw-bold text-dark fs-4">
                              {formatCurrency(statementState.summary.totalTransfers)}
                            </div>
                            <div className="small text-secondary">
                              {formatNumber(statementState.summary.transferCount)} transactions
                            </div>
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="rounded-4 border p-3 h-100">
                            <div className="small text-secondary mb-1">Loan Repayments</div>
                            <div className="fw-bold text-dark fs-4">
                              {formatCurrency(statementState.summary.totalLoanRepayments)}
                            </div>
                            <div className="small text-secondary">
                              {formatNumber(statementState.summary.loanRepaymentCount)} transactions
                            </div>
                          </div>
                        </div>
                        <div className="col-12">
                          <div className="rounded-4 border bg-body-tertiary p-3">
                            <div className="small text-secondary mb-1">All-Time Transaction Count</div>
                            <div className="fw-bold text-dark fs-3">
                              {formatNumber(statementState.summary.totalTransactionCount)}
                            </div>
                            <div className="small text-secondary">
                              Summary period: {statementState.summary.period}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-secondary">Summary will appear after statement generation.</div>
                    )}
                  </div>
                </article>
              </div>
            </section>

            <section className="card border-0 shadow-sm rounded-4">
              <div className="card-body p-4">
                <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-4">
                  <div>
                    <h2 className="h4 fw-bold text-dark mb-1">Transaction Ledger</h2>
                    <p className="mb-0 text-secondary">
                      Review every transaction line in the generated statement period.
                    </p>
                  </div>
                  <span className="badge text-bg-light rounded-pill px-3 py-2">
                    {formatNumber(transactionMeta.totalCount || transactions.length)} entries
                  </span>
                </div>

                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead className="table-light">
                      <tr>
                        <th className="py-3 fw-medium text-secondary">Date</th>
                        <th className="py-3 fw-medium text-secondary">Type</th>
                        <th className="py-3 fw-medium text-secondary text-end">Credit</th>
                        <th className="py-3 fw-medium text-secondary text-end">Debit</th>
                        <th className="py-3 fw-medium text-secondary text-end">Balance After</th>
                        <th className="py-3 fw-medium text-secondary">Status</th>
                        <th className="py-3 fw-medium text-secondary">Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.length ? (
                        transactions.map((transaction, index) => (
                          <tr
                            key={`${transaction.transactionDate}-${index}`}
                            className="transaction-history-row"
                            role="button"
                            tabIndex={0}
                            onClick={() => openTransactionReceipt(transaction)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault();
                                openTransactionReceipt(transaction);
                              }
                            }}
                          >
                            <td className="py-3 text-dark">
                              {formatDateTime(transaction.transactionDate)}
                            </td>
                            <td className="py-3 text-dark">
                              <div className="fw-semibold">{formatTransactionTypeLabel(transaction.transactionType)}</div>
                              {getTransactionDisplayId(transaction) ? (
                                <div className="small text-secondary">
                                  {getTransactionDisplayId(transaction)}
                                </div>
                              ) : null}
                              <div className="small text-primary pt-1">Click to view receipt</div>
                            </td>
                            <td className="py-3 text-end fw-semibold text-success">
                              {transaction.isCredit ? formatCurrency(transaction.amount) : '-'}
                            </td>
                            <td className="py-3 text-end fw-semibold text-danger">
                              {transaction.isCredit ? '-' : formatCurrency(transaction.amount)}
                            </td>
                            <td className="py-3 text-end text-dark">
                              {formatCurrency(transaction.balanceAfterTransaction)}
                            </td>
                            <td className="py-3">
                              <span className={`badge rounded-pill px-3 py-2 ${getTransactionStatusBadgeClass(transaction.status)}`}>
                                {transaction.status}
                              </span>
                            </td>
                            <td className="py-3 text-dark">{transaction.remarks || 'No remarks'}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="7" className="py-5 text-center text-secondary">
                            No transactions found for this statement.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <PaginationControls
                  page={transactionMeta.page || 1}
                  totalPages={transactionMeta.totalPages || 1}
                  hasPreviousPage={Boolean(transactionMeta.hasPreviousPage)}
                  hasNextPage={Boolean(transactionMeta.hasNextPage)}
                  onPrevious={() => loadStatement({ page: (transactionMeta.page || 1) - 1 })}
                  onNext={() => loadStatement({ page: (transactionMeta.page || 1) + 1 })}
                />
              </div>
            </section>
          </>
        ) : null}
      </div>
      <TransactionReceiptModal
        transaction={transactionReceiptState.transaction}
        isOpen={transactionReceiptState.isOpen}
        onClose={closeTransactionReceipt}
        onDownload={handleDownloadTransactionReceipt}
      />
    </AppShellLayout>
  );
}

export default CustomerReportsPage;
