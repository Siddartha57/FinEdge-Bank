import { useEffect, useMemo, useState } from 'react';

import AppShellLayout from 'layouts/AppShellLayout';
import { employeeLoanService } from 'services/employeeLoanService';
import { systemService } from 'services/systemService';
import { formatCurrency, formatNumber } from 'utils/formatters';
import { validateLoanDecisionForm } from 'utils/formValidation';
import {
  getLoanDisplayId,
  getRepaymentDisplayId,
} from 'utils/referenceIds';

const TAB_CONFIG = {
  pending: { key: 'pending', label: 'Pending Review' },
  all: { key: 'all', label: 'All Loans' },
  customer: { key: 'customer', label: 'Customer Loans' },
};

const DEFAULT_PAGE_SIZE = 5;
const DATA_FETCH_PAGE_SIZE = 100;
const EMI_PAGE_SIZE = 10;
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

const createListState = (isLoading = true) => ({
  isLoading,
  errorMessage: '',
  items: [],
  page: 1,
  pageSize: DEFAULT_PAGE_SIZE,
  totalCount: 0,
});

const createPendingFilters = () => ({ loanType: FILTER_ALL, fromDate: '', toDate: '', search: '' });
const createLoanFilters = () => ({
  loanType: FILTER_ALL,
  status: FILTER_ALL,
  fromDate: '',
  toDate: '',
  search: '',
});

const normalizeText = (value = '') => String(value).trim().toLowerCase();

const formatDateTime = (value, fallback = 'N/A') => {
  if (!value) return fallback;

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
  if (normalizedStatus.includes('approved') || normalizedStatus.includes('disbursed')) {
    return 'text-success bg-success-subtle';
  }
  if (normalizedStatus.includes('pending')) {
    return 'text-warning bg-warning-subtle';
  }
  if (normalizedStatus.includes('rejected') || normalizedStatus.includes('failed')) {
    return 'text-danger bg-danger-subtle';
  }
  return 'text-primary bg-primary-subtle';
};

const parseDateBoundary = (value, boundary = 'start') => {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return null;
  return boundary === 'end'
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day, 0, 0, 0, 0);
};

const matchesDateRange = (value, fromDate, toDate) => {
  if (!fromDate && !toDate) return true;
  if (!value) return false;
  const targetDate = new Date(value);
  if (Number.isNaN(targetDate.getTime())) return false;
  const startDate = parseDateBoundary(fromDate, 'start');
  const endDate = parseDateBoundary(toDate, 'end');
  if (startDate && targetDate < startDate) return false;
  if (endDate && targetDate > endDate) return false;
  return true;
};

const paginateItems = (items, page, pageSize) => {
  const startIndex = (Math.max(1, page) - 1) * pageSize;
  return items.slice(startIndex, startIndex + pageSize);
};

const createOptionList = (values = []) =>
  Array.from(new Set(values.filter(Boolean))).sort((left, right) => left.localeCompare(right));

const getCurrentDateInputValue = () => new Date().toISOString().split('T')[0];
const getLast30DaysInputValue = () => {
  const targetDate = new Date();
  targetDate.setDate(targetDate.getDate() - 30);
  return targetDate.toISOString().split('T')[0];
};

const loadAllPages = async (fetchPage) => {
  let page = 1;
  let totalPages = 1;
  const items = [];
  do {
    const response = await fetchPage(page);
    items.push(...(response.items || []));
    totalPages = response.totalPages || 1;
    page += 1;
  } while (page <= totalPages);
  return items;
};

const canDisburseLoan = (loan) => {
  const normalizedStatus = normalizeText(loan?.status);
  return (
    Boolean(loan) &&
    normalizedStatus !== 'disbursed' &&
    normalizedStatus !== 'rejected' &&
    (normalizedStatus === 'approved' || Boolean(loan?.approvedDate))
  );
};

const getRecommendationTone = (recommendation = '') => {
  const normalized = recommendation.toLowerCase();
  if (normalized.includes('eligible') && !normalized.includes('not')) return 'success';
  if (normalized.includes('not') || normalized.includes('reject')) return 'danger';
  return 'warning';
};

const getRepaymentNumber = (repayment = {}) => repayment.emI_Number ?? repayment.emiNumber ?? 'N/A';

function LoanFilters({
  filters,
  setFilters,
  loanTypes,
  statuses = [],
  showStatus = false,
  title,
  description,
  onLast30Days,
  onReset,
}) {
  return (
    <div className="rounded-4 border bg-white p-3 p-lg-4">
      <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
        <div>
          <h2 className="h5 fw-bold mb-1 text-dark">{title}</h2>
          <p className="mb-0 text-secondary">{description}</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <button type="button" className="btn btn-outline-primary" onClick={onLast30Days}>
            Last 30 Days
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={onReset}>
            Clear Filters
          </button>
        </div>
      </div>

      <div className="row g-3">
        <div className={`col-12 col-md-6 ${showStatus ? 'col-xl-2' : 'col-xl-3'}`}>
          <label className="form-label text-secondary">Loan Type</label>
          <select
            className="form-select"
            value={filters.loanType}
            onChange={(event) => setFilters((current) => ({ ...current, loanType: event.target.value }))}
          >
            <option value={FILTER_ALL}>All Loan Types</option>
            {loanTypes.map((loanType) => (
              <option value={loanType} key={loanType}>
                {loanType}
              </option>
            ))}
          </select>
        </div>
        {showStatus ? (
          <div className="col-12 col-md-6 col-xl-2">
            <label className="form-label text-secondary">Status</label>
            <select
              className="form-select"
              value={filters.status}
              onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value }))}
            >
              <option value={FILTER_ALL}>All Statuses</option>
              {statuses.map((status) => (
                <option value={status} key={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        <div className="col-12 col-md-6 col-xl-2">
          <label className="form-label text-secondary">From Date</label>
          <input
            type="date"
            className="form-control"
            value={filters.fromDate}
            onChange={(event) => setFilters((current) => ({ ...current, fromDate: event.target.value }))}
          />
        </div>
        <div className="col-12 col-md-6 col-xl-2">
          <label className="form-label text-secondary">To Date</label>
          <input
            type="date"
            className="form-control"
            value={filters.toDate}
            onChange={(event) => setFilters((current) => ({ ...current, toDate: event.target.value }))}
          />
        </div>
        <div className={`col-12 ${showStatus ? 'col-xl-4' : 'col-xl-5'}`}>
          <label className="form-label text-secondary">Search</label>
          <input
            type="text"
            className="form-control"
            placeholder="Loan type, account number, status"
            value={filters.search}
            onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))}
          />
        </div>
      </div>
    </div>
  );
}

function LoanTable({
  items,
  emptyMessage,
  onViewDetails,
  onViewFinancialSummary,
  onApprove,
  onReject,
  onDisburse,
  actionState,
  reviewActions = false,
}) {
  return (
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
            <th className="py-3 fw-medium text-secondary">Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.length ? (
            items.map((loan) => {
              const normalizedStatus = normalizeText(loan.status);
              const canReviewDecision = normalizedStatus === 'pending';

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
                <td className="py-3 text-dark">{loan.accountNumber}</td>
                <td className="py-3 text-end fw-semibold text-dark">{formatCurrency(loan.loanAmount)}</td>
                <td className="py-3 text-end text-dark">{formatCurrency(loan.emi)}</td>
                <td className="py-3">
                  <span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(loan.status)}`}>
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
                <td className="py-3">
                  <div className="d-flex flex-wrap gap-2">
                    <button type="button" className="btn btn-outline-primary btn-sm rounded-pill" onClick={() => onViewDetails(loan)}>
                      View Details
                    </button>
                    {onViewFinancialSummary && normalizedStatus === 'pending' ? (
                      <button type="button" className="btn btn-outline-secondary btn-sm rounded-pill" onClick={() => onViewFinancialSummary(loan)}>
                        Check Eligibility
                      </button>
                    ) : null}
                    {reviewActions ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-outline-success btn-sm rounded-pill"
                          onClick={() => onApprove(loan)}
                          disabled={actionState.submittingDecisionId === loan.loanId || !canReviewDecision}
                        >
                          {actionState.submittingDecisionId === loan.loanId ? 'Saving...' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger btn-sm rounded-pill"
                          onClick={() => onReject(loan)}
                          disabled={actionState.submittingDecisionId === loan.loanId || !canReviewDecision}
                        >
                          {actionState.submittingDecisionId === loan.loanId ? 'Saving...' : 'Reject'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-success btn-sm rounded-pill"
                          onClick={() => onDisburse(loan)}
                          disabled={actionState.disbursingId === loan.loanId || !canDisburseLoan(loan)}
                        >
                          {actionState.disbursingId === loan.loanId ? 'Disbursing...' : 'Disburse'}
                        </button>
                      </>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
            })
          ) : (
            <tr>
              <td colSpan="7" className="py-5 text-center text-secondary">
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function EmployeeLoansPage() {
  const [activeTab, setActiveTab] = useState(TAB_CONFIG.pending.key);
  const [reloadToken, setReloadToken] = useState(0);
  const [flashMessage, setFlashMessage] = useState({ type: '', text: '' });
  const [pendingState, setPendingState] = useState(createListState);
  const [allLoansState, setAllLoansState] = useState(createListState);
  const [customerLoansState, setCustomerLoansState] = useState({
    ...createListState(false),
    customerId: '',
    hasLoaded: false,
    lookupKey: 0,
  });
  const [pendingFilters, setPendingFilters] = useState(createPendingFilters);
  const [allLoanFilters, setAllLoanFilters] = useState(createLoanFilters);
  const [customerFilters, setCustomerFilters] = useState(createLoanFilters);
  const [customerLookupInput, setCustomerLookupInput] = useState('');
  const [detailModalState, setDetailModalState] = useState({
    isOpen: false,
    isLoading: false,
    errorMessage: '',
    loan: null,
    detail: null,
  });
  const [repaymentPage, setRepaymentPage] = useState(1);
  const [decisionModalState, setDecisionModalState] = useState({
    isOpen: false,
    loan: null,
    isApproved: true,
    remarks: '',
    errorMessage: '',
  });
  const [decisionErrors, setDecisionErrors] = useState({});
  const [financialModalState, setFinancialModalState] = useState({
    isOpen: false,
    isLoading: false,
    errorMessage: '',
    loan: null,
    summary: null,
  });
  const [actionState, setActionState] = useState({
    submittingDecisionId: null,
    disbursingId: null,
  });

  useEffect(() => {
    let isMounted = true;
    loadAllPages((page) => employeeLoanService.getPendingLoans({ page, pageSize: DATA_FETCH_PAGE_SIZE }))
      .then((items) => {
        if (isMounted) {
          setPendingState((current) => ({ ...current, isLoading: false, items, totalCount: items.length }));
        }
      })
      .catch((error) => {
        if (isMounted) {
          setPendingState((current) => ({
            ...current,
            isLoading: false,
            errorMessage: error.message || 'Unable to load pending loans.',
          }));
        }
      });
    return () => {
      isMounted = false;
    };
  }, [reloadToken]);

  useEffect(() => {
    let isMounted = true;
    loadAllPages((page) => employeeLoanService.getAllLoans({ page, pageSize: DATA_FETCH_PAGE_SIZE }))
      .then((items) => {
        if (isMounted) {
          setAllLoansState((current) => ({ ...current, isLoading: false, items, totalCount: items.length }));
        }
      })
      .catch((error) => {
        if (isMounted) {
          setAllLoansState((current) => ({
            ...current,
            isLoading: false,
            errorMessage: error.message || 'Unable to load bank loans.',
          }));
        }
      });
    return () => {
      isMounted = false;
    };
  }, [reloadToken]);

  useEffect(() => {
    if (!customerLoansState.customerId) {
      return undefined;
    }
    let isMounted = true;
    loadAllPages((page) =>
      employeeLoanService.getCustomerLoans(customerLoansState.customerId, {
        page,
        pageSize: DATA_FETCH_PAGE_SIZE,
      })
    )
      .then((items) => {
        if (isMounted) {
          setCustomerLoansState((current) => ({
            ...current,
            isLoading: false,
            items,
            totalCount: items.length,
            hasLoaded: true,
          }));
        }
      })
      .catch((error) => {
        if (isMounted) {
          setCustomerLoansState((current) => ({
            ...current,
            isLoading: false,
            errorMessage: error.message || 'Unable to load customer loans.',
            hasLoaded: true,
          }));
        }
      });
    return () => {
      isMounted = false;
    };
  }, [customerLoansState.customerId, customerLoansState.lookupKey, reloadToken]);

  useEffect(() => {
    if (!flashMessage.text) {
      return undefined;
    }
    const timeoutId = window.setTimeout(() => setFlashMessage({ type: '', text: '' }), 4000);
    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  useEffect(() => setPendingState((current) => ({ ...current, page: 1 })), [pendingFilters]);
  useEffect(() => setAllLoansState((current) => ({ ...current, page: 1 })), [allLoanFilters]);
  useEffect(() => setCustomerLoansState((current) => ({ ...current, page: 1 })), [customerFilters]);

  const loanTypeOptions = useMemo(() => {
    const merged = new Set(LOAN_TYPE_OPTIONS);
    [...pendingState.items, ...allLoansState.items, ...customerLoansState.items].forEach((loan) => {
      if (loan.loanTypeName) {
        merged.add(loan.loanTypeName);
      }
    });
    return Array.from(merged).sort((left, right) => left.localeCompare(right));
  }, [allLoansState.items, customerLoansState.items, pendingState.items]);

  const loanStatusOptions = useMemo(
    () => createOptionList([...allLoansState.items, ...customerLoansState.items].map((loan) => loan.status)),
    [allLoansState.items, customerLoansState.items]
  );
  const pendingReviewQueue = useMemo(() => {
    const queueMap = new Map();

    pendingState.items.forEach((loan) => {
      queueMap.set(loan.loanId, loan);
    });

    allLoansState.items.forEach((loan) => {
      const normalizedStatus = normalizeText(loan.status);
      if (normalizedStatus === 'approved' && !loan.disbursedDate) {
        queueMap.set(loan.loanId, loan);
      }
    });

    return Array.from(queueMap.values()).sort(
      (left, right) => new Date(right.appliedDate || 0).getTime() - new Date(left.appliedDate || 0).getTime()
    );
  }, [allLoansState.items, pendingState.items]);

  const filterLoans = (loans, filters, includeStatus = false) =>
    loans.filter((loan) => {
      const typeMatches = filters.loanType === FILTER_ALL || loan.loanTypeName === filters.loanType;
      const statusMatches = !includeStatus || filters.status === FILTER_ALL || loan.status === filters.status;
      const dateMatches = matchesDateRange(loan.appliedDate, filters.fromDate, filters.toDate);
      const searchMatches =
        !normalizeText(filters.search) ||
        [getLoanDisplayId(loan), loan.loanTypeName, loan.accountNumber, loan.status, loan.rejectionReason].some((value) =>
          normalizeText(value).includes(normalizeText(filters.search))
        );
      return typeMatches && statusMatches && dateMatches && searchMatches;
    });

  const filteredPendingLoans = useMemo(
    () => filterLoans(pendingReviewQueue, pendingFilters, false),
    [pendingFilters, pendingReviewQueue]
  );
  const filteredAllLoans = useMemo(
    () => filterLoans(allLoansState.items, allLoanFilters, true),
    [allLoanFilters, allLoansState.items]
  );
  const filteredCustomerLoans = useMemo(
    () => filterLoans(customerLoansState.items, customerFilters, true),
    [customerFilters, customerLoansState.items]
  );

  const pendingTotalPages = Math.max(1, Math.ceil(filteredPendingLoans.length / pendingState.pageSize));
  const allTotalPages = Math.max(1, Math.ceil(filteredAllLoans.length / allLoansState.pageSize));
  const customerTotalPages = Math.max(1, Math.ceil(filteredCustomerLoans.length / customerLoansState.pageSize));

  const currentPendingPage = Math.min(pendingState.page, pendingTotalPages);
  const currentAllPage = Math.min(allLoansState.page, allTotalPages);
  const currentCustomerPage = Math.min(customerLoansState.page, customerTotalPages);

  const paginatedPendingLoans = useMemo(
    () => paginateItems(filteredPendingLoans, currentPendingPage, pendingState.pageSize),
    [currentPendingPage, filteredPendingLoans, pendingState.pageSize]
  );
  const paginatedAllLoans = useMemo(
    () => paginateItems(filteredAllLoans, currentAllPage, allLoansState.pageSize),
    [allLoansState.pageSize, currentAllPage, filteredAllLoans]
  );
  const paginatedCustomerLoans = useMemo(
    () => paginateItems(filteredCustomerLoans, currentCustomerPage, customerLoansState.pageSize),
    [currentCustomerPage, customerLoansState.pageSize, filteredCustomerLoans]
  );

  const pendingExposure = useMemo(
    () => pendingReviewQueue.reduce((sum, loan) => sum + Number(loan.loanAmount || 0), 0),
    [pendingReviewQueue]
  );
  const bankLoanBook = useMemo(
    () => allLoansState.items.reduce((sum, loan) => sum + Number(loan.loanAmount || 0), 0),
    [allLoansState.items]
  );
  const disbursedLoanCount = useMemo(
    () => allLoansState.items.filter((loan) => normalizeText(loan.status) === 'disbursed').length,
    [allLoansState.items]
  );
  const repaymentTotalPages = useMemo(
    () =>
      Math.max(
        1,
        Math.ceil((detailModalState.detail?.repayments?.length || 0) / EMI_PAGE_SIZE)
      ),
    [detailModalState.detail]
  );
  const currentRepaymentPage = Math.min(repaymentPage, repaymentTotalPages);
  const paginatedRepayments = useMemo(
    () =>
      paginateItems(
        detailModalState.detail?.repayments || [],
        currentRepaymentPage,
        EMI_PAGE_SIZE
      ),
    [currentRepaymentPage, detailModalState.detail]
  );

  const refreshLoanData = () => setReloadToken((current) => current + 1);

  const handlePageChange = (tabKey, nextPage) => {
    if (nextPage < 1) return;
    if (tabKey === TAB_CONFIG.pending.key) {
      setPendingState((current) => ({ ...current, page: nextPage }));
    } else if (tabKey === TAB_CONFIG.all.key) {
      setAllLoansState((current) => ({ ...current, page: nextPage }));
    } else {
      setCustomerLoansState((current) => ({ ...current, page: nextPage }));
    }
  };

  const handleCustomerLookup = async (event) => {
    event.preventDefault();
    const searchValue = customerLookupInput.trim();

    if (!searchValue) {
      setCustomerLoansState((current) => ({
        ...current,
        errorMessage: "Enter a customer ID or reference ID to load that customer's loans.",
        hasLoaded: true,
      }));
      return;
    }

    setCustomerLoansState((current) => ({
      ...current,
      isLoading: true,
      errorMessage: '',
      hasLoaded: false,
      items: [],
      totalCount: 0,
      page: 1,
    }));

    try {
      const customerId = await systemService.resolveInternalId(searchValue);

      setCustomerLoansState((current) => ({
        ...current,
        customerId: String(customerId),
        page: 1,
        isLoading: true,
        errorMessage: '',
        hasLoaded: false,
        items: [],
        totalCount: 0,
        lookupKey: current.lookupKey + 1,
      }));
    } catch (error) {
      setCustomerLoansState((current) => ({
        ...current,
        customerId: '',
        isLoading: false,
        errorMessage:
          error.message || 'Unable to resolve the customer ID for loan lookup.',
        hasLoaded: true,
        items: [],
        totalCount: 0,
      }));
    }
  };

  const openDecisionModal = (loan, isApproved) => {
    setDecisionModalState({
      isOpen: true,
      loan,
      isApproved,
      remarks: isApproved ? 'Approved by employee' : '',
      errorMessage: '',
    });
    setDecisionErrors({});
  };

  const closeDecisionModal = () => {
    setDecisionModalState({
      isOpen: false,
      loan: null,
      isApproved: true,
      remarks: '',
      errorMessage: '',
    });
    setDecisionErrors({});
  };

  const handleApproveLoan = (loan) => {
    openDecisionModal(loan, true);
  };

  const handleRejectLoan = (loan) => {
    openDecisionModal(loan, false);
  };

  const submitLoanDecision = async () => {
    if (!decisionModalState.loan) {
      return;
    }

    const normalizedRemarks = decisionModalState.remarks.trim();
    const validationErrors = validateLoanDecisionForm({
      loanId: decisionModalState.loan.loanId,
      isApproved: decisionModalState.isApproved,
      remarks: normalizedRemarks,
    });

    if (Object.keys(validationErrors).length) {
      setDecisionErrors(validationErrors);
      setDecisionModalState((current) => ({
        ...current,
        errorMessage: Object.values(validationErrors).find(Boolean) || '',
      }));
      return;
    }

    if (!decisionModalState.isApproved && !normalizedRemarks) {
      setDecisionErrors({ remarks: 'Remarks are required when rejecting a loan.' });
      setDecisionModalState((current) => ({
        ...current,
        errorMessage: 'Remarks are required when rejecting a loan.',
      }));
      return;
    }

    setActionState((current) => ({
      ...current,
      submittingDecisionId: decisionModalState.loan.loanId,
    }));

    try {
      await employeeLoanService.approveLoan({
        loanId: decisionModalState.loan.loanId,
        isApproved: decisionModalState.isApproved,
        remarks: normalizedRemarks,
      });

      const loanDisplayId = getLoanDisplayId(decisionModalState.loan);

      setFlashMessage({
        type: 'success',
        text: decisionModalState.isApproved
          ? `${decisionModalState.loan.loanTypeName}${loanDisplayId ? ` (${loanDisplayId})` : ''} for ${decisionModalState.loan.accountNumber} approved successfully.`
          : `${decisionModalState.loan.loanTypeName}${loanDisplayId ? ` (${loanDisplayId})` : ''} for ${decisionModalState.loan.accountNumber} rejected successfully.`,
      });
      closeDecisionModal();
      refreshLoanData();
    } catch (error) {
      setDecisionModalState((current) => ({
        ...current,
        errorMessage: error.message || 'Unable to save the loan decision.',
      }));
    } finally {
      setActionState((current) => ({
        ...current,
        submittingDecisionId: null,
      }));
    }
  };

  const handleDisburseLoan = async (loan) => {
    setActionState((current) => ({ ...current, disbursingId: loan.loanId }));
    try {
      await employeeLoanService.disburseLoan(loan.loanId);
      const loanDisplayId = getLoanDisplayId(loan);
      setFlashMessage({
        type: 'success',
        text: `${loan.loanTypeName}${loanDisplayId ? ` (${loanDisplayId})` : ''} for ${loan.accountNumber} disbursed successfully.`,
      });
      refreshLoanData();
    } catch (error) {
      setFlashMessage({ type: 'danger', text: error.message || 'Unable to disburse the loan amount.' });
    } finally {
      setActionState((current) => ({ ...current, disbursingId: null }));
    }
  };

  const openLoanDetail = async (loan) => {
    setRepaymentPage(1);
    setDetailModalState({ isOpen: true, isLoading: true, errorMessage: '', loan, detail: null });
    try {
      const detail = await employeeLoanService.getLoanDetail(loan.loanId);
      setDetailModalState({ isOpen: true, isLoading: false, errorMessage: '', loan, detail });
    } catch (error) {
      setDetailModalState({
        isOpen: true,
        isLoading: false,
        errorMessage: error.message || 'Unable to load loan details.',
        loan,
        detail: null,
      });
    }
  };

  const openFinancialSummary = async (loan) => {
    setFinancialModalState({ isOpen: true, isLoading: true, errorMessage: '', loan, summary: null });
    try {
      const summary = await employeeLoanService.getLoanFinancialSummary(loan.loanId);
      setFinancialModalState({ isOpen: true, isLoading: false, errorMessage: '', loan, summary });
    } catch (error) {
      setFinancialModalState({
        isOpen: true,
        isLoading: false,
        errorMessage: error.message || 'Unable to load the eligibility summary.',
        loan,
        summary: null,
      });
    }
  };

  const applyLast30Days = (setFilters) =>
    setFilters((current) => ({
      ...current,
      fromDate: getLast30DaysInputValue(),
      toDate: getCurrentDateInputValue(),
    }));

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <h1 className="fw-bold mb-2 text-dark">Loans</h1>
          <p className="mb-0 text-secondary fs-5">
            Review pending loan requests, inspect customer loan history, and take approval or disbursement actions.
          </p>
        </section>

        {flashMessage.text ? (
          <div className={`alert alert-${flashMessage.type} rounded-4 border-0 mb-0`}>{flashMessage.text}</div>
        ) : null}

        <section className="row g-4">
          <div className="col-12 col-md-6 col-xl-3">
            <article className="card border-0 shadow-sm rounded-4 h-100"><div className="card-body p-4"><div className="small text-secondary mb-1">Pending Review Queue</div><div className="fw-bold text-dark display-6 mb-2">{formatNumber(pendingReviewQueue.length)}</div><div className="text-secondary">Pending and approved loans waiting for action</div></div></article>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <article className="card border-0 shadow-sm rounded-4 h-100"><div className="card-body p-4"><div className="small text-secondary mb-1">Pending Exposure</div><div className="fw-bold text-dark display-6 mb-2">{formatCurrency(pendingExposure)}</div><div className="text-secondary">Total pending amount</div></div></article>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <article className="card border-0 shadow-sm rounded-4 h-100"><div className="card-body p-4"><div className="small text-secondary mb-1">Bank Loan Book</div><div className="fw-bold text-dark display-6 mb-2">{formatCurrency(bankLoanBook)}</div><div className="text-secondary">{formatNumber(allLoansState.totalCount)} total loans</div></div></article>
          </div>
          <div className="col-12 col-md-6 col-xl-3">
            <article className="card border-0 shadow-sm rounded-4 h-100"><div className="card-body p-4"><div className="small text-secondary mb-1">Disbursed Loans</div><div className="fw-bold text-dark display-6 mb-2">{formatNumber(disbursedLoanCount)}</div><div className="text-secondary">Already released to customers</div></div></article>
          </div>
        </section>

        <section className="card border-0 shadow-sm rounded-4 overflow-hidden">
          <div className="card-header bg-white border-bottom-0 px-0 pt-0">
            <ul className="nav nav-tabs nav-fill border-0" role="tablist">
              {Object.values(TAB_CONFIG).map((tab) => (
                <li className="nav-item" role="presentation" key={tab.key}>
                  <button
                    type="button"
                    className={`nav-link rounded-0 py-3 fw-semibold ${activeTab === tab.key ? 'active text-info border-info border-0 border-bottom border-2' : 'text-secondary border-0'}`}
                    onClick={() => setActiveTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="card-body p-4">
            {activeTab === TAB_CONFIG.pending.key ? (
              <div className="d-grid gap-4">
                <LoanFilters
                  filters={pendingFilters}
                  setFilters={setPendingFilters}
                  loanTypes={loanTypeOptions}
                  title="Pending Loan Filters"
                  description="Filter by loan type, application range, and account search."
                  onLast30Days={() => applyLast30Days(setPendingFilters)}
                  onReset={() => setPendingFilters(createPendingFilters())}
                />
                {pendingState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mb-0">{pendingState.errorMessage}</div> : null}
                {!pendingState.errorMessage && pendingState.isLoading ? <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div> : null}
                {!pendingState.errorMessage && !pendingState.isLoading ? (
                  <>
                    <LoanTable
                      items={paginatedPendingLoans}
                      emptyMessage="No pending loans matched the selected filters."
                      onViewDetails={openLoanDetail}
                      onViewFinancialSummary={openFinancialSummary}
                      onApprove={handleApproveLoan}
                      onReject={handleRejectLoan}
                      onDisburse={handleDisburseLoan}
                      actionState={actionState}
                      reviewActions
                    />
                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                      <div className="text-secondary fs-5">Page {currentPendingPage} of {pendingTotalPages} | Filtered Pending Loans: {filteredPendingLoans.length}</div>
                      <div className="btn-group" role="group"><button type="button" className="btn btn-outline-secondary" onClick={() => handlePageChange(TAB_CONFIG.pending.key, currentPendingPage - 1)} disabled={currentPendingPage <= 1}>Previous</button><button type="button" className="btn btn-outline-secondary" disabled>{currentPendingPage}</button><button type="button" className="btn btn-outline-secondary" onClick={() => handlePageChange(TAB_CONFIG.pending.key, currentPendingPage + 1)} disabled={currentPendingPage >= pendingTotalPages}>Next</button></div>
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}

            {activeTab === TAB_CONFIG.all.key ? (
              <div className="d-grid gap-4">
                <LoanFilters
                  filters={allLoanFilters}
                  setFilters={setAllLoanFilters}
                  loanTypes={loanTypeOptions}
                  statuses={loanStatusOptions}
                  showStatus
                  title="All Loan Filters"
                  description="Filter the bank loan book by type, status, range, and account search."
                  onLast30Days={() => applyLast30Days(setAllLoanFilters)}
                  onReset={() => setAllLoanFilters(createLoanFilters())}
                />
                {allLoansState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mb-0">{allLoansState.errorMessage}</div> : null}
                {!allLoansState.errorMessage && allLoansState.isLoading ? <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div> : null}
                {!allLoansState.errorMessage && !allLoansState.isLoading ? (
                  <>
                    <LoanTable
                      items={paginatedAllLoans}
                      emptyMessage="No loans matched the selected filters."
                      onViewDetails={openLoanDetail}
                      onViewFinancialSummary={openFinancialSummary}
                      actionState={actionState}
                    />
                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                      <div className="text-secondary fs-5">Page {currentAllPage} of {allTotalPages} | Filtered Loans: {filteredAllLoans.length}</div>
                      <div className="btn-group" role="group"><button type="button" className="btn btn-outline-secondary" onClick={() => handlePageChange(TAB_CONFIG.all.key, currentAllPage - 1)} disabled={currentAllPage <= 1}>Previous</button><button type="button" className="btn btn-outline-secondary" disabled>{currentAllPage}</button><button type="button" className="btn btn-outline-secondary" onClick={() => handlePageChange(TAB_CONFIG.all.key, currentAllPage + 1)} disabled={currentAllPage >= allTotalPages}>Next</button></div>
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}

            {activeTab === TAB_CONFIG.customer.key ? (
              <div className="d-grid gap-4">
                <div className="rounded-4 border bg-white p-3 p-lg-4">
                  <h2 className="h5 fw-bold mb-1 text-dark">Customer Loan Lookup</h2>
                  <p className="mb-3 text-secondary">Enter a customer ID or customer reference ID to view all loans for that customer.</p>
                  <form className="row g-3" onSubmit={handleCustomerLookup}>
                    <div className="col-12 col-lg-8"><label className="form-label text-secondary">Customer ID or Reference ID</label><input type="text" className="form-control form-control-lg" value={customerLookupInput} onChange={(event) => setCustomerLookupInput(event.target.value)} placeholder="Enter customer ID or customer reference ID" /></div>
                    <div className="col-12 col-lg-4 d-flex align-items-end"><button type="submit" className="btn btn-primary w-100 py-3 fw-semibold rounded-4">Load Customer Loans</button></div>
                  </form>
                </div>
                {customerLoansState.customerId ? <LoanFilters filters={customerFilters} setFilters={setCustomerFilters} loanTypes={loanTypeOptions} statuses={loanStatusOptions} showStatus title="Customer Loan Filters" description="Filter this customer's loan history by type, status, range, and account search." onLast30Days={() => applyLast30Days(setCustomerFilters)} onReset={() => setCustomerFilters(createLoanFilters())} /> : null}
                {customerLoansState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mb-0">{customerLoansState.errorMessage}</div> : null}
                {!customerLoansState.customerId && !customerLoansState.hasLoaded ? <div className="rounded-4 border bg-body-tertiary p-5 text-center text-secondary">Load a customer ID or reference ID to see that customer's loan history.</div> : null}
                {customerLoansState.customerId && customerLoansState.isLoading ? <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div> : null}
                {customerLoansState.customerId && !customerLoansState.isLoading ? (
                  <>
                    <LoanTable
                      items={paginatedCustomerLoans}
                      emptyMessage="No customer loans matched the selected filters."
                      onViewDetails={openLoanDetail}
                      onViewFinancialSummary={openFinancialSummary}
                      actionState={actionState}
                    />
                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                      <div className="text-secondary fs-5">Page {currentCustomerPage} of {customerTotalPages} | Filtered Customer Loans: {filteredCustomerLoans.length}</div>
                      <div className="btn-group" role="group"><button type="button" className="btn btn-outline-secondary" onClick={() => handlePageChange(TAB_CONFIG.customer.key, currentCustomerPage - 1)} disabled={currentCustomerPage <= 1}>Previous</button><button type="button" className="btn btn-outline-secondary" disabled>{currentCustomerPage}</button><button type="button" className="btn btn-outline-secondary" onClick={() => handlePageChange(TAB_CONFIG.customer.key, currentCustomerPage + 1)} disabled={currentCustomerPage >= customerTotalPages}>Next</button></div>
                    </div>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </section>
      </div>

      <div className={`modal fade ${detailModalState.isOpen ? 'show d-block' : ''}`} tabIndex="-1" style={{ backgroundColor: detailModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent' }}>
        <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Loan Details</h2>
                <p className="mb-0 text-secondary">
                  {detailModalState.loan?.loanTypeName || 'Selected loan'}
                  {getLoanDisplayId(detailModalState.loan || detailModalState.detail || {})
                    ? ` | ${getLoanDisplayId(detailModalState.loan || detailModalState.detail || {})}`
                    : ''}
                </p>
              </div>
              <button type="button" className="btn-close" onClick={() => setDetailModalState({ isOpen: false, isLoading: false, errorMessage: '', loan: null, detail: null })} />
            </div>
            <div className="modal-body pt-4">
              {detailModalState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mb-0">{detailModalState.errorMessage}</div> : null}
              {!detailModalState.errorMessage && detailModalState.isLoading ? <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div> : null}
              {!detailModalState.errorMessage && !detailModalState.isLoading && detailModalState.detail ? (
                <div className="d-grid gap-4">
                  <div className="row g-3">
                    <div className="col-md-3"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Loan Amount</div><div className="fw-bold text-dark fs-4">{formatCurrency(detailModalState.detail.loanAmount)}</div></div></div>
                    <div className="col-md-3"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Monthly EMI</div><div className="fw-bold text-dark fs-4">{formatCurrency(detailModalState.detail.emi)}</div></div></div>
                    <div className="col-md-3"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Remaining EMIs</div><div className="fw-bold text-dark fs-4">{formatNumber(detailModalState.detail.remainingEMIs)}</div></div></div>
                    <div className="col-md-3"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Outstanding</div><div className="fw-bold text-dark fs-4">{formatCurrency(detailModalState.detail.totalAmountRemaining)}</div></div></div>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Customer Name</div><div className="fw-semibold text-dark">{detailModalState.detail.customerName}</div></div></div>
                    <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Customer Email</div><div className="fw-semibold text-dark">{detailModalState.detail.customerEmail}</div></div></div>
                    <div className="col-md-4"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Loan Type</div><div className="fw-semibold text-dark">{detailModalState.detail.loanType}</div>{getLoanDisplayId(detailModalState.detail) ? <div className="small text-secondary pt-1">{getLoanDisplayId(detailModalState.detail)}</div> : null}</div></div>
                    <div className="col-md-4"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Account Number</div><div className="fw-semibold text-dark">{detailModalState.detail.accountNumber}</div></div></div>
                    <div className="col-md-4"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Status</div><div><span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(detailModalState.detail.status)}`}>{detailModalState.detail.status}</span></div></div></div>
                  </div>
                  <div className="rounded-4 border bg-white p-3 p-lg-4">
                    <h3 className="h5 fw-bold text-dark mb-3">Repayment Schedule</h3>
                    <div className="table-responsive">
                      <table className="table align-middle mb-0">
                        <thead className="table-light"><tr><th className="py-3 fw-medium text-secondary">EMI No.</th><th className="py-3 fw-medium text-secondary text-end">Amount</th><th className="py-3 fw-medium text-secondary">Payment Date</th><th className="py-3 fw-medium text-secondary">Status</th></tr></thead>
                        <tbody>
                          {paginatedRepayments.length ? paginatedRepayments.map((repayment) => (
                            <tr key={getRepaymentNumber(repayment)}>
                              <td className="py-3 text-dark">
                                {getRepaymentDisplayId(repayment) ? (
                                  <div>{getRepaymentDisplayId(repayment)}</div>
                                ) : null}
                                <div className="small text-secondary">EMI #{getRepaymentNumber(repayment)}</div>
                              </td>
                              <td className="py-3 text-end fw-semibold text-dark">{formatCurrency(repayment.amount)}</td>
                              <td className="py-3 text-dark">{formatDateTime(repayment.paymentDate)}</td>
                              <td className="py-3"><span className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(repayment.isPaid ? 'Paid' : 'Pending')}`}>{repayment.isPaid ? 'Paid' : 'Pending'}</span></td>
                            </tr>
                          )) : <tr><td colSpan="4" className="py-5 text-center text-secondary">No repayment schedule is available for this loan.</td></tr>}
                        </tbody>
                      </table>
                    </div>
                    {detailModalState.detail.repayments?.length ? (
                      <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pt-3">
                        <div className="text-secondary">
                          Page {currentRepaymentPage} of {repaymentTotalPages} | Total EMIs:{' '}
                          {formatNumber(detailModalState.detail.repayments.length)}
                        </div>
                        <div className="btn-group" role="group" aria-label="Repayment pagination">
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => setRepaymentPage((current) => current - 1)}
                            disabled={currentRepaymentPage <= 1}
                          >
                            Previous
                          </button>
                          <button type="button" className="btn btn-outline-secondary" disabled>
                            {currentRepaymentPage}
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline-secondary"
                            onClick={() => setRepaymentPage((current) => current + 1)}
                            disabled={currentRepaymentPage >= repaymentTotalPages}
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className={`modal fade ${decisionModalState.isOpen ? 'show d-block' : ''}`} tabIndex="-1" style={{ backgroundColor: decisionModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent' }}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">
                  {decisionModalState.isApproved ? 'Approve Loan' : 'Reject Loan'}
                </h2>
                <p className="mb-0 text-secondary">
                  {decisionModalState.loan?.loanTypeName || 'Selected loan'} |{' '}
                  {getLoanDisplayId(decisionModalState.loan || {}) || 'Reference not available'} | {decisionModalState.loan?.accountNumber || 'Account'}
                </p>
              </div>
              <button type="button" className="btn-close" onClick={closeDecisionModal} />
            </div>
            <div className="modal-body pt-4">
              {decisionModalState.errorMessage ? (
                <div className="alert alert-danger rounded-4 border-0">
                  {decisionModalState.errorMessage}
                </div>
              ) : null}
              <div className="rounded-4 border bg-body-tertiary p-3 mb-3">
                <div className="small text-secondary mb-1">Decision Summary</div>
                <div className="fw-semibold text-dark">
                  {decisionModalState.isApproved
                    ? 'This loan will be marked as approved and can then be disbursed.'
                    : 'This loan will be rejected and removed from the disbursement flow.'}
                </div>
              </div>
              <div>
                <label className="form-label text-secondary">Remarks</label>
                <textarea
                  className={`form-control rounded-4 ${decisionErrors.remarks ? 'is-invalid' : ''}`}
                  rows="4"
                  value={decisionModalState.remarks}
                  onChange={(event) =>
                    {
                      setDecisionModalState((current) => ({
                        ...current,
                        remarks: event.target.value,
                        errorMessage: '',
                      }));
                      setDecisionErrors((current) => ({
                        ...current,
                        remarks: '',
                      }));
                    }
                  }
                  placeholder={
                    decisionModalState.isApproved
                      ? 'Add approval notes for audit reference'
                      : 'Enter the rejection reason'
                  }
                />
                {decisionErrors.remarks ? (
                  <div className="invalid-feedback d-block">{decisionErrors.remarks}</div>
                ) : null}
              </div>
            </div>
            <div className="modal-footer border-top-0 pt-0">
              <button type="button" className="btn btn-light border rounded-4 px-4 py-2" onClick={closeDecisionModal}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn ${decisionModalState.isApproved ? 'btn-success' : 'btn-danger'} rounded-4 px-4 py-2 fw-semibold`}
                onClick={submitLoanDecision}
                disabled={actionState.submittingDecisionId === decisionModalState.loan?.loanId}
              >
                {actionState.submittingDecisionId === decisionModalState.loan?.loanId
                  ? 'Saving...'
                  : decisionModalState.isApproved
                    ? 'Approve Loan'
                    : 'Reject Loan'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className={`modal fade ${financialModalState.isOpen ? 'show d-block' : ''}`} tabIndex="-1" style={{ backgroundColor: financialModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent' }}>
        <div className="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Check Eligibility</h2>
                <p className="mb-0 text-secondary">{financialModalState.loan?.loanTypeName || 'Selected loan'}</p>
              </div>
              <button type="button" className="btn-close" onClick={() => setFinancialModalState({ isOpen: false, isLoading: false, errorMessage: '', loan: null, summary: null })} />
            </div>
            <div className="modal-body pt-4">
              {financialModalState.errorMessage ? <div className="alert alert-danger rounded-4 border-0 mb-0">{financialModalState.errorMessage}</div> : null}
              {!financialModalState.errorMessage && financialModalState.isLoading ? <div className="d-flex justify-content-center py-5"><div className="spinner-border text-primary" role="status" /></div> : null}
              {!financialModalState.errorMessage && !financialModalState.isLoading && financialModalState.summary ? (
                <div className="d-grid gap-4">
                  <div className="row g-3">
                    <div className="col-md-3"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Inbound</div><div className="fw-bold text-dark fs-4">{formatCurrency(financialModalState.summary.totalInbound)}</div></div></div>
                    <div className="col-md-3"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Outbound</div><div className="fw-bold text-dark fs-4">{formatCurrency(financialModalState.summary.totalOutbound)}</div></div></div>
                    <div className="col-md-3"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Net Flow</div><div className="fw-bold text-dark fs-4">{formatCurrency(financialModalState.summary.netFlow)}</div></div></div>
                    <div className="col-md-3"><div className="rounded-4 border bg-body-tertiary p-3 h-100"><div className="small text-secondary mb-1">Existing Active Loans</div><div className="fw-bold text-dark fs-4">{formatNumber(financialModalState.summary.existingActiveLoans)}</div></div></div>
                  </div>
                  <div className="row g-3">
                    <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Customer Name</div><div className="fw-semibold text-dark">{financialModalState.summary.customerName}</div></div></div>
                    <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Email</div><div className="fw-semibold text-dark">{financialModalState.summary.email}</div></div></div>
                    <div className="col-md-4"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Phone</div><div className="fw-semibold text-dark">{financialModalState.summary.phoneNumber}</div></div></div>
                    <div className="col-md-4"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Account Number</div><div className="fw-semibold text-dark">{financialModalState.summary.accountNumber}</div></div></div>
                    <div className="col-md-4"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Account Age</div><div className="fw-semibold text-dark">{formatNumber(financialModalState.summary.accountAgeDays)} days</div></div></div>
                    <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Requested Amount</div><div className="fw-semibold text-dark">{formatCurrency(financialModalState.summary.requestedLoanAmount)}</div></div></div>
                    <div className="col-md-6"><div className="border rounded-4 p-3 h-100 bg-white"><div className="small text-secondary mb-1">Requested EMI</div><div className="fw-semibold text-dark">{formatCurrency(financialModalState.summary.requestedEMI)}</div></div></div>
                  </div>
                  <div className={`rounded-4 border border-${getRecommendationTone(financialModalState.summary.recommendation)} bg-${getRecommendationTone(financialModalState.summary.recommendation)} bg-opacity-10 p-4`}>
                    <div className={`h4 fw-bold mb-2 text-${getRecommendationTone(financialModalState.summary.recommendation)}`}>{financialModalState.summary.recommendation || 'Review Required'}</div>
                    <div className="text-dark">{financialModalState.summary.recommendationReason}</div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </AppShellLayout>
  );
}

export default EmployeeLoansPage;
