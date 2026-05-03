import { useEffect, useMemo, useState } from 'react';

import AppShellLayout from 'layouts/AppShellLayout';
import { employeeAccountService } from 'services/employeeAccountService';
import { formatCurrency, formatNumber } from 'utils/formatters';
import { getBranchDisplayId, getCustomerDisplayId } from 'utils/referenceIds';

const TAB_CONFIG = {
  pending: { key: 'pending', label: 'Pending Accounts' },
  closure: { key: 'closure', label: 'Closure Requests' },
};

const DEFAULT_PAGE_SIZE = 5;
const ACCOUNT_TYPE_OPTIONS = ['Savings', 'Current'];
const SORT_OPTIONS = [
  { value: 'Balance', label: 'Balance' },
  { value: 'CreatedAt', label: 'Created Date' },
];

const createListState = () => ({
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

const createPendingFilters = () => ({
  accountType: '',
  sortBy: 'Balance',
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

const calculateAge = (dateOfBirth) => {
  if (!dateOfBirth) {
    return 'N/A';
  }

  const birthDate = new Date(dateOfBirth);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDelta = today.getMonth() - birthDate.getMonth();

  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }

  return age;
};

const getStatusBadgeClass = (status = '') => {
  const normalizedStatus = status.toLowerCase();

  if (normalizedStatus.includes('active') || normalizedStatus.includes('approved')) {
    return 'text-success bg-success-subtle';
  }

  if (normalizedStatus.includes('pending')) {
    return 'text-warning bg-warning-subtle';
  }

  if (
    normalizedStatus.includes('inactive') ||
    normalizedStatus.includes('rejected') ||
    normalizedStatus.includes('closed')
  ) {
    return 'text-danger bg-danger-subtle';
  }

  return 'text-primary bg-primary-subtle';
};

const getPendingClosureAccounts = (items = []) =>
  items.filter((account) => Boolean(account?.isActive) && Boolean(account?.isCloseRequested));

function EmployeeAccountsPage() {
  const [activeTab, setActiveTab] = useState(TAB_CONFIG.pending.key);
  const [reloadToken, setReloadToken] = useState(0);
  const [flashMessage, setFlashMessage] = useState({ type: '', text: '' });
  const [pendingFilters, setPendingFilters] = useState(createPendingFilters);
  const [pendingState, setPendingState] = useState(createListState);
  const [closureState, setClosureState] = useState(createListState);
  const [reviewModalState, setReviewModalState] = useState({
    isOpen: false,
    account: null,
  });
  const [actionState, setActionState] = useState({
    approvingId: null,
    rejectingId: null,
    closingId: null,
  });

  useEffect(() => {
    let isMounted = true;

    const loadPendingAccounts = async () => {
      setPendingState((current) => ({
        ...current,
        isLoading: true,
        errorMessage: '',
      }));

      try {
        const response = await employeeAccountService.getPendingAccounts({
          page: pendingState.page,
          pageSize: pendingState.pageSize,
          accountType: pendingFilters.accountType || undefined,
          sortBy: pendingFilters.sortBy,
        });

        if (!isMounted) {
          return;
        }

        setPendingState((current) => ({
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

        setPendingState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load pending accounts.',
        }));
      }
    };

    loadPendingAccounts();

    return () => {
      isMounted = false;
    };
  }, [pendingFilters, pendingState.page, pendingState.pageSize, reloadToken]);

  useEffect(() => {
    let isMounted = true;

    const loadClosureRequests = async () => {
      setClosureState((current) => ({
        ...current,
        isLoading: true,
        errorMessage: '',
      }));

      try {
        const response = await employeeAccountService.getClosureRequests({
          page: closureState.page,
          pageSize: closureState.pageSize,
        });
        const filteredClosureAccounts = getPendingClosureAccounts(response.items || []);

        if (!isMounted) {
          return;
        }

        setClosureState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: '',
          items: filteredClosureAccounts,
          page: response.page || current.page,
          pageSize: response.pageSize || current.pageSize,
          totalCount: filteredClosureAccounts.length,
          totalPages: Math.max(
            1,
            Math.ceil(filteredClosureAccounts.length / (response.pageSize || current.pageSize || 1))
          ),
          hasPreviousPage: Boolean(response.hasPreviousPage),
          hasNextPage: Boolean(response.hasNextPage),
        }));
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setClosureState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load closure requests.',
        }));
      }
    };

    loadClosureRequests();

    return () => {
      isMounted = false;
    };
  }, [closureState.page, closureState.pageSize, reloadToken]);

  useEffect(() => {
    if (!flashMessage.text) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFlashMessage({ type: '', text: '' });
    }, 4000);

    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  const pendingInitialDepositOnPage = useMemo(
    () => pendingState.items.reduce((sum, account) => sum + Number(account.initialDeposit || 0), 0),
    [pendingState.items]
  );

  const closureBalanceOnPage = useMemo(
    () => closureState.items.reduce((sum, account) => sum + Number(account.balance || 0), 0),
    [closureState.items]
  );

  const resetPendingFilters = () => {
    setPendingFilters(createPendingFilters());
    setPendingState((current) => ({
      ...current,
      page: 1,
    }));
  };

  const refreshLists = () => {
    setReloadToken((current) => current + 1);
  };

  const handleApprove = async (account) => {
    setActionState((current) => ({
      ...current,
      approvingId: account.accountId,
    }));

    try {
      await employeeAccountService.approveAccount(account.accountId);
      setFlashMessage({
        type: 'success',
        text: `${account.accountNumber} approved successfully.`,
      });
      setReviewModalState((current) =>
        current.account?.accountId === account.accountId ? { isOpen: false, account: null } : current
      );
      refreshLists();
    } catch (error) {
      setFlashMessage({
        type: 'danger',
        text: error.message || 'Unable to approve account.',
      });
    } finally {
      setActionState((current) => ({
        ...current,
        approvingId: null,
      }));
    }
  };

  const handleReject = async (account) => {
    setActionState((current) => ({
      ...current,
      rejectingId: account.accountId,
    }));

    try {
      await employeeAccountService.rejectAccount(account.accountId);
      setFlashMessage({
        type: 'success',
        text: `${account.accountNumber} rejected successfully.`,
      });
      setReviewModalState((current) =>
        current.account?.accountId === account.accountId ? { isOpen: false, account: null } : current
      );
      refreshLists();
    } catch (error) {
      setFlashMessage({
        type: 'danger',
        text: error.message || 'Unable to reject account.',
      });
    } finally {
      setActionState((current) => ({
        ...current,
        rejectingId: null,
      }));
    }
  };

  const handleCloseAccount = async (account) => {
    setActionState((current) => ({
      ...current,
      closingId: account.accountId,
    }));

    try {
      await employeeAccountService.closeAccount(account.accountId);
      setFlashMessage({
        type: 'success',
        text: `${account.accountNumber} closed successfully.`,
      });
      refreshLists();
    } catch (error) {
      setFlashMessage({
        type: 'danger',
        text: error.message || 'Unable to close account.',
      });
    } finally {
      setActionState((current) => ({
        ...current,
        closingId: null,
      }));
    }
  };

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <h1 className="fw-bold mb-2 text-dark">Accounts</h1>
          <p className="mb-0 text-secondary fs-5">
            Review pending account applications and process customer account closure requests.
          </p>
        </section>

        {flashMessage.text ? (
          <div className={`alert alert-${flashMessage.type} rounded-4 border-0 mb-0`}>
            {flashMessage.text}
          </div>
        ) : null}

        <section className="row g-4">
          <div className="col-12 col-md-4">
            <article className="card border-0 shadow-sm rounded-4 h-100">
              <div className="card-body p-4">
                <div className="small text-secondary mb-1">Pending Applications</div>
                <div className="fw-bold text-dark display-6 mb-2">
                  {formatNumber(pendingState.totalCount)}
                </div>
                <div className="text-secondary">
                  {formatNumber(pendingState.items.length)} on current page
                </div>
              </div>
            </article>
          </div>
          <div className="col-12 col-md-4">
            <article className="card border-0 shadow-sm rounded-4 h-100">
              <div className="card-body p-4">
                <div className="small text-secondary mb-1">Initial Deposit On Page</div>
                <div className="fw-bold text-dark display-6 mb-2">
                  {formatCurrency(pendingInitialDepositOnPage)}
                </div>
                <div className="text-secondary">Applications under current review</div>
              </div>
            </article>
          </div>
          <div className="col-12 col-md-4">
            <article className="card border-0 shadow-sm rounded-4 h-100">
              <div className="card-body p-4">
                <div className="small text-secondary mb-1">Closure Requests</div>
                <div className="fw-bold text-dark display-6 mb-2">
                  {formatNumber(closureState.totalCount)}
                </div>
                <div className="text-secondary">
                  {formatCurrency(closureBalanceOnPage)} on current page
                </div>
              </div>
            </article>
          </div>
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
            {activeTab === TAB_CONFIG.pending.key ? (
              <div className="d-grid gap-4">
                <div className="rounded-4 border bg-white p-3 p-lg-4">
                  <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 mb-3">
                    <div>
                      <h2 className="h5 fw-bold mb-1 text-dark">Pending Account Filters</h2>
                      <p className="mb-0 text-secondary">
                        Filter pending accounts by type and sort order.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={resetPendingFilters}
                    >
                      Clear Filters
                    </button>
                  </div>

                  <div className="row g-3">
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Account Type</label>
                      <select
                        className="form-select"
                        value={pendingFilters.accountType}
                        onChange={(event) => {
                          setPendingFilters((current) => ({
                            ...current,
                            accountType: event.target.value,
                          }));
                          setPendingState((current) => ({ ...current, page: 1 }));
                        }}
                      >
                        <option value="">All Types</option>
                        {ACCOUNT_TYPE_OPTIONS.map((type) => (
                          <option value={type} key={type}>
                            {type}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-6 col-xl-2">
                      <label className="form-label text-secondary">Sort By</label>
                      <select
                        className="form-select"
                        value={pendingFilters.sortBy}
                        onChange={(event) => {
                          setPendingFilters((current) => ({
                            ...current,
                            sortBy: event.target.value,
                          }));
                          setPendingState((current) => ({ ...current, page: 1 }));
                        }}
                      >
                        {SORT_OPTIONS.map((option) => (
                          <option value={option.value} key={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {pendingState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0 mb-0">
                    {pendingState.errorMessage}
                  </div>
                ) : pendingState.isLoading ? (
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
                            <th className="py-3 fw-medium text-secondary">Customer</th>
                            <th className="py-3 fw-medium text-secondary">Branch</th>
                            <th className="py-3 fw-medium text-secondary text-end">Initial Deposit</th>
                            <th className="py-3 fw-medium text-secondary text-center">Existing Accounts</th>
                            <th className="py-3 fw-medium text-secondary text-end">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pendingState.items.length ? (
                            pendingState.items.map((account) => (
                              <tr key={account.accountId}>
                                <td className="py-3">
                                  <div className="fw-semibold text-dark">{account.accountNumber}</div>
                                  <div className="small text-secondary">{account.accountType}</div>
                                  <div className="small text-secondary">
                                    Created: {formatDateTime(account.createdAt)}
                                  </div>
                                </td>
                                <td className="py-3 text-dark">
                                  <div className="fw-semibold">{account.customerName}</div>
                                  {getCustomerDisplayId(account) ? (
                                    <div className="small text-secondary">{getCustomerDisplayId(account)}</div>
                                  ) : null}
                                  <div className="small text-secondary">{account.email}</div>
                                  <div className="small text-secondary">{account.phoneNumber}</div>
                                </td>
                                <td className="py-3 text-dark">
                                  <div>{account.branchName}</div>
                                  {getBranchDisplayId(account) ? (
                                    <div className="small text-secondary">{getBranchDisplayId(account)}</div>
                                  ) : null}
                                  <div className="small text-secondary">{account.ifscCode}</div>
                                </td>
                                <td className="py-3 text-end fw-semibold text-dark">
                                  {formatCurrency(account.initialDeposit)}
                                </td>
                                <td className="py-3 text-center text-dark">
                                  <div>{formatNumber(account.activeAccounts)} active</div>
                                  <div className="small text-secondary">
                                    {formatNumber(account.totalAccounts)} total
                                  </div>
                                </td>
                                <td className="py-3 text-end">
                                  <div className="d-flex flex-wrap justify-content-end gap-2">
                                    <button
                                      type="button"
                                      className="btn btn-outline-primary btn-sm rounded-pill"
                                      onClick={() =>
                                        setReviewModalState({ isOpen: true, account })
                                      }
                                    >
                                      View Details
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline-success btn-sm rounded-pill"
                                      onClick={() => handleApprove(account)}
                                      disabled={actionState.approvingId === account.accountId}
                                    >
                                      {actionState.approvingId === account.accountId
                                        ? 'Approving...'
                                        : 'Approve'}
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-outline-danger btn-sm rounded-pill"
                                      onClick={() => handleReject(account)}
                                      disabled={actionState.rejectingId === account.accountId}
                                    >
                                      {actionState.rejectingId === account.accountId
                                        ? 'Rejecting...'
                                        : 'Reject'}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="6" className="py-5 text-center text-secondary">
                                No pending accounts matched the selected filters.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                      <div className="text-secondary fs-5">
                        Page {pendingState.page} of {pendingState.totalPages} | Total Pending:{' '}
                        {pendingState.totalCount}
                      </div>
                      <div className="btn-group" role="group" aria-label="Pending account pagination">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            setPendingState((current) => ({
                              ...current,
                              page: current.page - 1,
                            }))
                          }
                          disabled={!pendingState.hasPreviousPage}
                        >
                          Previous
                        </button>
                        <button type="button" className="btn btn-outline-secondary" disabled>
                          {pendingState.page}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            setPendingState((current) => ({
                              ...current,
                              page: current.page + 1,
                            }))
                          }
                          disabled={!pendingState.hasNextPage}
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            ) : null}

            {activeTab === TAB_CONFIG.closure.key ? (
              <div className="d-grid gap-4">
                {closureState.errorMessage ? (
                  <div className="alert alert-danger rounded-4 border-0 mb-0">
                    {closureState.errorMessage}
                  </div>
                ) : closureState.isLoading ? (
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
                            <th className="py-3 fw-medium text-secondary">Closure Request</th>
                            <th className="py-3 fw-medium text-secondary text-end">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {closureState.items.length ? (
                            closureState.items.map((account) => (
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
                                <td className="py-3">
                                  <span
                                    className={`badge rounded-pill px-3 py-2 ${getStatusBadgeClass(
                                      account.isCloseRequested ? 'Pending' : 'Closed'
                                    )}`}
                                  >
                                    {account.isCloseRequested ? 'Pending Review' : 'Closed'}
                                  </span>
                                  <div className="small text-secondary pt-2">
                                    Requested: {formatDateTime(account.closeRequestedDate)}
                                  </div>
                                </td>
                                <td className="py-3 text-end">
                                  <button
                                    type="button"
                                    className="btn btn-danger btn-sm rounded-pill px-3"
                                    onClick={() => handleCloseAccount(account)}
                                    disabled={actionState.closingId === account.accountId}
                                  >
                                    {actionState.closingId === account.accountId
                                      ? 'Closing...'
                                      : 'Close Account'}
                                  </button>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan="6" className="py-5 text-center text-secondary">
                                No closure requests are pending right now.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3">
                      <div className="text-secondary fs-5">
                        Page {closureState.page} of {closureState.totalPages} | Total Requests:{' '}
                        {closureState.totalCount}
                      </div>
                      <div className="btn-group" role="group" aria-label="Closure pagination">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            setClosureState((current) => ({
                              ...current,
                              page: current.page - 1,
                            }))
                          }
                          disabled={!closureState.hasPreviousPage}
                        >
                          Previous
                        </button>
                        <button type="button" className="btn btn-outline-secondary" disabled>
                          {closureState.page}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() =>
                            setClosureState((current) => ({
                              ...current,
                              page: current.page + 1,
                            }))
                          }
                          disabled={!closureState.hasNextPage}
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
      </div>

      <div
        className={`modal fade ${reviewModalState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={reviewModalState.isOpen ? 'true' : 'false'}
        style={{ backgroundColor: reviewModalState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent' }}
      >
        <div className="modal-dialog modal-xl modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Pending Account Review</h2>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setReviewModalState({ isOpen: false, account: null })}
              />
            </div>

            <div className="modal-body pt-4">
              {reviewModalState.account ? (
                <div className="row g-3">
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Customer Name</div>
                      <div className="fw-semibold text-dark">{reviewModalState.account.customerName}</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Email</div>
                      <div className="fw-semibold text-dark">{reviewModalState.account.email}</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Phone Number</div>
                      <div className="fw-semibold text-dark">{reviewModalState.account.phoneNumber}</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Gender / Age</div>
                      <div className="fw-semibold text-dark">
                        {reviewModalState.account.gender || 'N/A'} /{' '}
                        {reviewModalState.account.age || calculateAge(reviewModalState.account.dateOfBirth)}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">PAN Number</div>
                      <div className="fw-semibold text-dark">{reviewModalState.account.panNumber || 'N/A'}</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Aadhaar Number</div>
                      <div className="fw-semibold text-dark">
                        {reviewModalState.account.aadhaarNumber || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Account Type</div>
                      <div className="fw-semibold text-dark">{reviewModalState.account.accountType}</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Initial Deposit</div>
                      <div className="fw-semibold text-dark">
                        {formatCurrency(reviewModalState.account.initialDeposit)}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Branch / IFSC</div>
                      <div className="fw-semibold text-dark">
                        {reviewModalState.account.branchName} / {reviewModalState.account.ifscCode}
                      </div>
                      {getBranchDisplayId(reviewModalState.account) ? (
                        <div className="small text-secondary pt-2">
                          {getBranchDisplayId(reviewModalState.account)}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Nominee Details</div>
                      <div className="fw-semibold text-dark">
                        {reviewModalState.account.nomineeDetails || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-12">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Address</div>
                      <div className="fw-semibold text-dark">
                        {[
                          reviewModalState.account.address,
                          reviewModalState.account.city,
                          reviewModalState.account.state,
                          reviewModalState.account.pincode,
                        ]
                          .filter(Boolean)
                          .join(', ') || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Nationality</div>
                      <div className="fw-semibold text-dark">
                        {reviewModalState.account.nationality || 'N/A'}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Existing Accounts</div>
                      <div className="fw-semibold text-dark">
                        {formatNumber(reviewModalState.account.activeAccounts)} active /{' '}
                        {formatNumber(reviewModalState.account.totalAccounts)} total
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="modal-footer border-top-0 pt-0">
              <button
                type="button"
                className="btn btn-light border rounded-4 px-4 py-2"
                onClick={() => setReviewModalState({ isOpen: false, account: null })}
              >
                Close
              </button>
              <button
                type="button"
                className="btn btn-danger rounded-4 px-4 py-2 fw-semibold"
                onClick={() => handleReject(reviewModalState.account)}
                disabled={
                  !reviewModalState.account ||
                  actionState.rejectingId === reviewModalState.account.accountId
                }
              >
                {reviewModalState.account &&
                actionState.rejectingId === reviewModalState.account.accountId
                  ? 'Rejecting...'
                  : 'Reject Account'}
              </button>
              <button
                type="button"
                className="btn btn-success rounded-4 px-4 py-2 fw-semibold"
                onClick={() => handleApprove(reviewModalState.account)}
                disabled={
                  !reviewModalState.account ||
                  actionState.approvingId === reviewModalState.account.accountId
                }
              >
                {reviewModalState.account &&
                actionState.approvingId === reviewModalState.account.accountId
                  ? 'Approving...'
                  : 'Approve Account'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShellLayout>
  );
}

export default EmployeeAccountsPage;
