import { useEffect, useMemo, useState } from 'react';

import AppShellLayout from 'layouts/AppShellLayout';
import { branchService } from 'services/branchService';
import { reportService } from 'services/reportService';
import { formatCurrency, formatNumber } from 'utils/formatters';
import { getBranchDisplayId } from 'utils/referenceIds';

const FINEDGE_BANK_ID = 3;
const DEFAULT_PAGE_SIZE = 5;

const createBranchesState = () => ({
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

function AdminBranchesPage() {
  const [branchesState, setBranchesState] = useState(createBranchesState);
  const [activityState, setActivityState] = useState({
    isLoading: true,
    errorMessage: '',
    items: [],
  });
  const [detailsState, setDetailsState] = useState({
    isOpen: false,
    branch: null,
  });
  const [flashMessage, setFlashMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    const loadBranches = async () => {
      setBranchesState((current) => ({
        ...current,
        isLoading: true,
        errorMessage: '',
      }));

      try {
        const response = await branchService.getBranchesByBank(FINEDGE_BANK_ID, {
          page: branchesState.page,
          pageSize: branchesState.pageSize,
        });

        if (!isMounted) {
          return;
        }

        setBranchesState((current) => ({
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

        setBranchesState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load branches.',
        }));
      }
    };

    loadBranches();

    return () => {
      isMounted = false;
    };
  }, [branchesState.page, branchesState.pageSize]);

  useEffect(() => {
    let isMounted = true;

    const loadBranchActivity = async () => {
      setActivityState({
        isLoading: true,
        errorMessage: '',
        items: [],
      });

      try {
        const response = await reportService.getBranchActivity();

        if (!isMounted) {
          return;
        }

        setActivityState({
          isLoading: false,
          errorMessage: '',
          items: response || [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setActivityState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load branch activity.',
          items: [],
        });
      }
    };

    loadBranchActivity();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (!flashMessage) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => {
      setFlashMessage('');
    }, 3500);

    return () => window.clearTimeout(timeoutId);
  }, [flashMessage]);

  const branchCards = useMemo(() => {
    const activityMap = new Map(
      activityState.items.map((item) => [item.branchId, item])
    );

    return branchesState.items.map((branch) => ({
      ...branch,
      activity: activityMap.get(branch.branchId) || null,
    }));
  }, [activityState.items, branchesState.items]);

  const overview = useMemo(() => {
    const totals = branchCards.reduce(
      (accumulator, branch) => {
        accumulator.totalBranches += 1;
        accumulator.totalAccounts += Number(branch.activity?.totalAccountsOpened || 0);
        accumulator.totalActiveAccounts += Number(branch.activity?.activeAccounts || 0);
        accumulator.totalTransactionVolume += Number(branch.activity?.totalTransactionVolume || 0);
        return accumulator;
      },
      {
        totalBranches: 0,
        totalAccounts: 0,
        totalActiveAccounts: 0,
        totalTransactionVolume: 0,
      }
    );

    return [
      {
        label: 'Total Branches',
        value: formatNumber(totals.totalBranches),
        shellClass: 'bg-info bg-opacity-10 text-info',
      },
      {
        label: 'Total Accounts',
        value: formatNumber(totals.totalAccounts),
        shellClass: 'bg-success bg-opacity-10 text-success',
      },
      {
        label: 'Active Accounts',
        value: formatNumber(totals.totalActiveAccounts),
        shellClass: 'bg-primary bg-opacity-10 text-primary',
      },
      {
        label: 'Avg. Accounts/Branch',
        value: formatNumber(
          totals.totalBranches
            ? Math.round(totals.totalAccounts / totals.totalBranches)
            : 0
        ),
        shellClass: 'bg-warning bg-opacity-10 text-warning',
      },
    ];
  }, [branchCards]);

  const isLoading = branchesState.isLoading || activityState.isLoading;
  const errorMessage = branchesState.errorMessage || activityState.errorMessage;

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section>
          <div>
            <h1 className="fw-bold mb-2 text-dark">Branch Management</h1>
            <p className="mb-0 text-secondary fs-5">Manage bank branches and locations</p>
          </div>
        </section>

        {flashMessage ? (
          <div className="alert alert-info rounded-4 border-0 mb-0">{flashMessage}</div>
        ) : null}

        {errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0 mb-0">{errorMessage}</div>
        ) : null}

        {isLoading ? (
          <div className="d-flex justify-content-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          <>
            <section className="row g-4">
              {branchCards.map((branch) => (
                <div className="col-12 col-xl-6" key={branch.branchId}>
                  <article className="card border-0 shadow-sm rounded-4 h-100">
                    <div className="card-body p-4 d-flex flex-column gap-4">
                        <div className="d-flex align-items-start gap-3">
                            <div className="rounded-4 bg-info bg-gradient text-white d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: '54px', height: '54px' }}>
                              <i className="bi bi-building fs-3" />
                            </div>
                            <div>
                              <h2 className="h3 fw-bold mb-2 text-dark">{branch.branchName}</h2>
                            {getBranchDisplayId(branch) ? (
                              <div className="text-secondary mb-1">{getBranchDisplayId(branch)}</div>
                            ) : null}
                            <div className="text-secondary mb-2">
                              IFSC: <span className="fw-semibold text-dark">{branch.ifscCode}</span>
                            </div>
                            <div className="d-flex align-items-start gap-2 text-secondary">
                              <i className="bi bi-geo-alt fs-5 mt-1" />
                              <div>
                                <div>{branch.address}</div>
                                <div>
                                  {branch.city}, {branch.state}
                                </div>
                                </div>
                              </div>
                            </div>
                        </div>

                      <div className="row g-3 pt-2 border-top">
                        <div className="col-6">
                          <div className="small text-secondary mb-1">
                            <i className="bi bi-wallet2 me-2" />
                            Accounts
                          </div>
                          <div className="fw-bold text-dark display-6">
                            {formatNumber(branch.activity?.totalAccountsOpened || 0)}
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="small text-secondary mb-1">
                            <i className="bi bi-arrow-left-right me-2" />
                            Transactions
                          </div>
                          <div className="fw-bold text-dark display-6">
                            {formatNumber(branch.activity?.totalTransactions || 0)}
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="small text-secondary mb-1">
                            <i className="bi bi-check-circle me-2" />
                            Active Accounts
                          </div>
                          <div className="fw-bold text-dark fs-2">
                            {formatNumber(branch.activity?.activeAccounts || 0)}
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="small text-secondary mb-1">
                            <i className="bi bi-bank me-2" />
                            Loan Applications
                          </div>
                          <div className="fw-bold text-dark fs-2">
                            {formatNumber(branch.activity?.totalLoanApplications || 0)}
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-top">
                        <button
                          type="button"
                          className="btn btn-primary rounded-4 w-100 py-3 fw-medium"
                          onClick={() => setDetailsState({ isOpen: true, branch })}
                        >
                          <i className="bi bi-eye me-2" />
                          View Details
                        </button>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </section>

            <section className="card border-0 shadow-sm rounded-4">
              <div className="card-body p-4">
                <h2 className="fw-bold text-dark mb-4">Branch Network Overview</h2>

                <div className="row g-4">
                  {overview.map((item) => (
                    <div className="col-12 col-md-6 col-xl-3" key={item.label}>
                      <div className={`rounded-4 border p-4 text-center h-100 ${item.shellClass}`}>
                        <div className="text-secondary mb-2">{item.label}</div>
                        <div className="fw-bold text-dark display-5">{item.value}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="d-flex flex-column flex-md-row align-items-md-center justify-content-between gap-3 pt-4">
                  <div className="text-secondary fs-5">
                    Page {branchesState.page} of {branchesState.totalPages} | Total Branches:{' '}
                    {branchesState.totalCount}
                  </div>

                  <div className="btn-group" role="group" aria-label="Branch pagination">
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() =>
                        setBranchesState((current) => ({ ...current, page: current.page - 1 }))
                      }
                      disabled={!branchesState.hasPreviousPage}
                    >
                      <i className="bi bi-chevron-left me-1" />
                      Previous
                    </button>
                    <button type="button" className="btn btn-outline-secondary" disabled>
                      {branchesState.page}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      onClick={() =>
                        setBranchesState((current) => ({ ...current, page: current.page + 1 }))
                      }
                      disabled={!branchesState.hasNextPage}
                    >
                      Next
                      <i className="bi bi-chevron-right ms-1" />
                    </button>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>

      <div
        className={`modal fade ${detailsState.isOpen ? 'show d-block' : ''}`}
        tabIndex="-1"
        role="dialog"
        aria-modal={detailsState.isOpen ? 'true' : 'false'}
        style={{ backgroundColor: detailsState.isOpen ? 'rgba(12, 23, 43, 0.45)' : 'transparent' }}
      >
        <div className="modal-dialog modal-xl modal-dialog-centered">
          <div className="modal-content rounded-4 border-0 shadow">
            <div className="modal-header border-bottom-0 pb-0">
              <div>
                <h2 className="modal-title h4 fw-bold mb-1 text-dark">Branch Overview</h2>
                <p className="mb-0 text-secondary">
                  {detailsState.branch?.branchName || 'Selected branch'}
                  {getBranchDisplayId(detailsState.branch || {})
                    ? ` | ${getBranchDisplayId(detailsState.branch || {})}`
                    : ''}
                </p>
              </div>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => setDetailsState({ isOpen: false, branch: null })}
              />
            </div>

            <div className="modal-body pt-4">
              {detailsState.branch ? (
                <div className="row g-3">
                  <div className="col-12">
                    <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-3 rounded-4 border bg-body-tertiary p-4">
                      <div>
                        <div className="small text-uppercase fw-semibold text-info mb-2">Branch Profile</div>
                        <div className="fw-bold text-dark fs-3">{detailsState.branch.branchName}</div>
                        {getBranchDisplayId(detailsState.branch) ? (
                          <div className="text-secondary">{getBranchDisplayId(detailsState.branch)}</div>
                        ) : null}
                        <div className="text-secondary pt-2">
                          {detailsState.branch.address}
                        </div>
                        <div className="text-secondary">
                          {detailsState.branch.city}, {detailsState.branch.state}
                        </div>
                      </div>
                      <div className="row g-3 w-100 w-lg-auto" style={{ maxWidth: '520px' }}>
                        <div className="col-6">
                          <div className="border rounded-4 p-3 bg-white h-100">
                            <div className="small text-secondary mb-1">IFSC Code</div>
                            <div className="fw-semibold text-dark">{detailsState.branch.ifscCode}</div>
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="border rounded-4 p-3 bg-white h-100">
                            <div className="small text-secondary mb-1">Manager</div>
                            <div className="fw-semibold text-dark">
                              {detailsState.branch.managerName || 'N/A'}
                            </div>
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="border rounded-4 p-3 bg-white h-100">
                            <div className="small text-secondary mb-1">Phone</div>
                            <div className="fw-semibold text-dark">
                              {detailsState.branch.branchPhone || 'N/A'}
                            </div>
                          </div>
                        </div>
                        <div className="col-6">
                          <div className="border rounded-4 p-3 bg-white h-100">
                            <div className="small text-secondary mb-1">Email</div>
                            <div className="fw-semibold text-dark">
                              {detailsState.branch.branchEmail || 'N/A'}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="col-12 pt-2">
                    <div className="fw-bold text-dark h5 mb-1">Operational Summary</div>
                    <div className="text-secondary">All branch metrics currently available in the system.</div>
                  </div>

                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-success bg-opacity-10">
                      <div className="small text-secondary mb-1">Accounts Opened</div>
                      <div className="fw-bold text-dark display-6">
                        {formatNumber(detailsState.branch.activity?.totalAccountsOpened || 0)}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-primary bg-opacity-10">
                      <div className="small text-secondary mb-1">Active Accounts</div>
                      <div className="fw-bold text-dark display-6">
                        {formatNumber(detailsState.branch.activity?.activeAccounts || 0)}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-danger bg-opacity-10">
                      <div className="small text-secondary mb-1">Inactive Accounts</div>
                      <div className="fw-bold text-dark display-6">
                        {formatNumber(
                          Math.max(
                            Number(detailsState.branch.activity?.totalAccountsOpened || 0) -
                              Number(detailsState.branch.activity?.activeAccounts || 0),
                            0
                          )
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-info bg-opacity-10">
                      <div className="small text-secondary mb-1">Loan Applications</div>
                      <div className="fw-bold text-dark display-6">
                        {formatNumber(detailsState.branch.activity?.totalLoanApplications || 0)}
                      </div>
                    </div>
                  </div>

                  <div className="col-12 pt-2">
                    <div className="fw-bold text-dark h5 mb-1">Transactions & Lending</div>
                    <div className="text-secondary">Current branch loan and transaction performance snapshot.</div>
                  </div>

                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Total Transactions</div>
                      <div className="fw-semibold text-dark">
                        {formatNumber(detailsState.branch.activity?.totalTransactions || 0)}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Transaction Volume</div>
                      <div className="fw-semibold text-dark">
                        {formatCurrency(detailsState.branch.activity?.totalTransactionVolume || 0)}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Average Transaction Value</div>
                      <div className="fw-semibold text-dark">
                        {formatCurrency(
                          Number(detailsState.branch.activity?.totalTransactions || 0)
                            ? Number(detailsState.branch.activity?.totalTransactionVolume || 0) /
                                Number(detailsState.branch.activity?.totalTransactions || 1)
                            : 0
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="border rounded-4 p-3 h-100 bg-body-tertiary">
                      <div className="small text-secondary mb-1">Accounts with Activity</div>
                      <div className="fw-semibold text-dark">
                        {detailsState.branch.activity?.totalAccountsOpened
                          ? `${(
                              (Number(detailsState.branch.activity?.activeAccounts || 0) /
                                Number(detailsState.branch.activity?.totalAccountsOpened || 1)) *
                              100
                            ).toFixed(0)}% active`
                          : 'No account activity'}
                      </div>
                    </div>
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

export default AdminBranchesPage;
