import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import AppShellLayout from 'layouts/AppShellLayout';
import { APP_ROUTES } from 'constants/routes';
import { employeeAccountService } from 'services/employeeAccountService';
import { employeeLoanService } from 'services/employeeLoanService';
import { reportService } from 'services/reportService';
import { formatCurrency, formatNumber } from 'utils/formatters';
import { getLoanDisplayId } from 'utils/referenceIds';

const capabilityGroups = [
  {
    title: 'Transaction Desk',
    icon: 'bi-cash-stack',
    variant: 'info',
    path: APP_ROUTES.EMPLOYEE_TRANSACTIONS,
    items: [
      'Verify customer withdrawal tokens',
      'Disburse loan cash requests',
      'Deposit money into customer accounts',
    ],
  },
  {
    title: 'Account Operations',
    icon: 'bi-wallet2',
    variant: 'primary',
    path: APP_ROUTES.EMPLOYEE_ACCOUNTS,
    items: [
      'Review and approve new customer accounts',
      'Reject accounts after review when required',
      'Handle pending closure requests and close accounts',
    ],
  },
  {
    title: 'Loan Operations',
    icon: 'bi-bank',
    variant: 'warning',
    path: APP_ROUTES.EMPLOYEE_LOANS,
    items: [
      'See pending loan applications',
      'Approve or reject loan disbursements',
      'Review customer-wise and bank-wide loan details',
    ],
  },
  {
    title: 'Operational Reports',
    icon: 'bi-file-earmark-bar-graph',
    variant: 'success',
    path: APP_ROUTES.EMPLOYEE_REPORTS,
    items: [
      'Customer transaction reports',
      'Daily financial summaries',
      'Loan disbursement reports',
    ],
  },
];

function EmployeeDashboardPage() {
  const navigate = useNavigate();
  const [lookupInput, setLookupInput] = useState('');
  const [dashboardState, setDashboardState] = useState({
    isLoading: true,
    errorMessage: '',
    pendingAccounts: 0,
    closureRequests: 0,
    pendingLoans: 0,
    approvedAwaitingDisbursement: 0,
    todaysSummary: null,
    latestDisbursements: [],
  });

  useEffect(() => {
    let isMounted = true;
    const today = new Date().toISOString().split('T')[0];

    const loadDashboard = async () => {
      setDashboardState((current) => ({
        ...current,
        isLoading: true,
        errorMessage: '',
      }));

      try {
        const [
          pendingAccountsResponse,
          closureResponse,
          pendingLoansResponse,
          allLoansResponse,
          todaysSummary,
          disbursementResponse,
        ] = await Promise.all([
          employeeAccountService.getPendingAccounts({ page: 1, pageSize: 100, sortBy: 'CreatedAt' }),
          employeeAccountService.getClosureRequests({ page: 1, pageSize: 100 }),
          employeeLoanService.getPendingLoans({ page: 1, pageSize: 100 }),
          employeeLoanService.getAllLoans({ page: 1, pageSize: 100 }),
          reportService.getDailyTransactionsReport(today).catch(() => null),
          reportService.getLoanDisbursementReport({ page: 1, pageSize: 5 }).catch(() => ({ items: [] })),
        ]);

        if (!isMounted) {
          return;
        }

        const allLoans = allLoansResponse.items || [];
        const approvedAwaitingDisbursement = allLoans.filter(
          (loan) =>
            String(loan.status || '').toLowerCase() === 'approved' &&
            !loan.disbursedDate
        ).length;

        setDashboardState({
          isLoading: false,
          errorMessage: '',
          pendingAccounts: pendingAccountsResponse.totalCount || 0,
          closureRequests: closureResponse.totalCount || 0,
          pendingLoans: pendingLoansResponse.totalCount || 0,
          approvedAwaitingDisbursement,
          todaysSummary,
          latestDisbursements: disbursementResponse.items || [],
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setDashboardState((current) => ({
          ...current,
          isLoading: false,
          errorMessage: error.message || 'Unable to load employee dashboard.',
        }));
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  const operationalCards = useMemo(
    () => [
      {
        label: 'Pending Accounts',
        value: formatNumber(dashboardState.pendingAccounts),
        note: 'New customer accounts awaiting validation',
        icon: 'bi-person-check',
        tone: 'primary',
      },
      {
        label: 'Closure Requests',
        value: formatNumber(dashboardState.closureRequests),
        note: 'Customer accounts ready for closure review',
        icon: 'bi-wallet2',
        tone: 'danger',
      },
      {
        label: 'Pending Loans',
        value: formatNumber(dashboardState.pendingLoans),
        note: 'Loan applications waiting for decision',
        icon: 'bi-bank',
        tone: 'warning',
      },
      {
        label: 'Approved Pending Disbursal',
        value: formatNumber(dashboardState.approvedAwaitingDisbursement),
        note: 'Approved loans still waiting for cash release',
        icon: 'bi-cash-coin',
        tone: 'success',
      },
    ],
    [
      dashboardState.approvedAwaitingDisbursement,
      dashboardState.closureRequests,
      dashboardState.pendingAccounts,
      dashboardState.pendingLoans,
    ]
  );

  const handleLookupSubmit = (event) => {
    event.preventDefault();

    const normalizedSearch = lookupInput.trim();

    if (!normalizedSearch) {
      return;
    }

    navigate(`${APP_ROUTES.STAFF_CUSTOMER_LOOKUP}?q=${encodeURIComponent(normalizedSearch)}`);
  };

  return (
    <AppShellLayout>
      <div className="d-flex flex-column gap-4">
        <section className="bg-white rounded-4 shadow-sm border p-4 p-lg-5">
          <h1 className="fw-bold mb-3 text-dark">Employee Dashboard</h1>
          <p className="mb-0 text-secondary fs-5">
            Branch operations snapshot with current queues, today's movement, and quick access to daily employee workflows.
          </p>
        </section>

        <section className="d-none">
          <div className="row g-4 align-items-end">
            <div className="col-12 col-xl-7">
              <div className="small text-uppercase fw-semibold text-info mb-2">Global Customer Search</div>
              <h2 className="fw-bold text-dark mb-2">Launch Customer 360° Overview</h2>
              <p className="mb-0 text-secondary">
                Search by customer ID, email, phone, Aadhaar, PAN, or account number to inspect a full customer relationship quickly.
              </p>
            </div>
            <div className="col-12 col-xl-5">
              <form onSubmit={handleLookupSubmit} className="d-flex flex-column gap-3">
                <input
                  type="text"
                  className="form-control form-control-lg rounded-4"
                  value={lookupInput}
                  onChange={(event) => setLookupInput(event.target.value)}
                  placeholder="Search by Customer ID, Email, Phone, Aadhaar, PAN, or Account Number..."
                />
                <div className="d-flex flex-wrap gap-2">
                  <button type="submit" className="btn btn-primary rounded-4 px-4">
                    Search Customer
                  </button>
                  <Link to={APP_ROUTES.STAFF_CUSTOMER_LOOKUP} className="btn btn-outline-primary rounded-4 px-4">
                    Open Lookup Page
                  </Link>
                </div>
              </form>
            </div>
          </div>
        </section>

        {dashboardState.errorMessage ? (
          <div className="alert alert-danger rounded-4 border-0 mb-0">
            {dashboardState.errorMessage}
          </div>
        ) : null}

        {dashboardState.isLoading ? (
          <div className="d-flex justify-content-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : (
          <>
            <section className="row g-4">
              {operationalCards.map((card) => (
                <div className="col-12 col-md-6 col-xl-3" key={card.label}>
                  <article className="card border-0 shadow-sm rounded-4 h-100">
                    <div className="card-body p-4">
                      <div className="d-flex align-items-start justify-content-between gap-3 mb-3">
                        <div>
                          <div className="small text-secondary mb-1">{card.label}</div>
                          <div className="fw-bold text-dark display-6 mb-2">{card.value}</div>
                          <div className="text-secondary">{card.note}</div>
                        </div>
                        <div
                          className={`rounded-4 d-inline-flex align-items-center justify-content-center bg-${card.tone} bg-opacity-10 text-${card.tone}`}
                          style={{ width: '52px', height: '52px' }}
                        >
                          <i className={`bi ${card.icon} fs-3`} />
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              ))}
            </section>

            <section className="row g-4">
              <div className="col-12 col-xl-6">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <div className="d-flex align-items-center justify-content-between gap-3 mb-4">
                      <div>
                        <h2 className="h4 fw-bold text-dark mb-1">Today's Branch Movement</h2>
                        <p className="mb-0 text-secondary">Cash and transaction snapshot for today.</p>
                      </div>
                      <i className="bi bi-graph-up-arrow text-info fs-2" />
                    </div>

                    {dashboardState.todaysSummary ? (
                      <div className="row g-3">
                        <div className="col-12 col-md-6">
                          <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                            <div className="small text-secondary mb-1">Total Deposits</div>
                            <div className="fw-bold text-dark fs-3">
                              {formatCurrency(dashboardState.todaysSummary.totalDeposits)}
                            </div>
                          </div>
                        </div>
                        <div className="col-12 col-md-6">
                          <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                            <div className="small text-secondary mb-1">Total Withdrawals</div>
                            <div className="fw-bold text-dark fs-3">
                              {formatCurrency(dashboardState.todaysSummary.totalWithdrawals)}
                            </div>
                          </div>
                        </div>
                        <div className="col-12 col-md-6">
                          <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                            <div className="small text-secondary mb-1">Total Transfers</div>
                            <div className="fw-bold text-dark fs-3">
                              {formatCurrency(dashboardState.todaysSummary.totalTransfers)}
                            </div>
                          </div>
                        </div>
                        <div className="col-12 col-md-6">
                          <div className="rounded-4 border bg-body-tertiary p-3 h-100">
                            <div className="small text-secondary mb-1">Transactions Today</div>
                            <div className="fw-bold text-dark fs-3">
                              {formatNumber(dashboardState.todaysSummary.totalTransactionCount)}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-4 border bg-body-tertiary p-4 text-secondary">
                        Today's financial summary is not available yet.
                      </div>
                    )}
                  </div>
                </article>
              </div>

              <div className="col-12 col-xl-6">
                <article className="card border-0 shadow-sm rounded-4 h-100">
                  <div className="card-body p-4">
                    <div className="d-flex align-items-center justify-content-between gap-3 mb-4">
                      <div>
                        <h2 className="h4 fw-bold text-dark mb-1">Latest Loan Disbursements</h2>
                        <p className="mb-0 text-secondary">Most recent released loans from the bank report feed.</p>
                      </div>
                      <i className="bi bi-journal-check text-success fs-2" />
                    </div>

                    <div className="d-grid gap-3">
                      {dashboardState.latestDisbursements.length ? (
                        dashboardState.latestDisbursements.map((item) => (
                          <div key={`${item.loanId}-${item.disbursementDate}`} className="rounded-4 border px-3 py-3">
                            <div className="d-flex flex-column flex-lg-row align-items-lg-center justify-content-between gap-2">
                              <div>
                                <div className="fw-semibold text-dark">{item.customerName || 'Customer'}</div>
                                <div className="small text-secondary">
                                  {item.loanType}
                                  {getLoanDisplayId(item) ? ` | ${getLoanDisplayId(item)}` : ''}
                                  {item.accountNumber ? ` | ${item.accountNumber}` : ''}
                                </div>
                              </div>
                              <div className="text-lg-end">
                                <div className="fw-semibold text-dark">
                                  {formatCurrency(item.disbursedAmount)}
                                </div>
                                <div className="small text-secondary">
                                  {new Intl.DateTimeFormat('en-IN', {
                                    day: '2-digit',
                                    month: 'short',
                                    year: 'numeric',
                                  }).format(new Date(item.disbursementDate))}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-4 border bg-body-tertiary p-4 text-secondary">
                          No recent disbursements are available.
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              </div>
            </section>
          </>
        )}

        <section className="row g-4">
          {capabilityGroups.map((group) => (
            <div className="col-12 col-md-6" key={group.title}>
              <article className="card border-0 shadow-sm rounded-4 h-100">
                <div className="card-body p-4 d-flex flex-column">
                  <div className="d-flex align-items-center gap-3 mb-3">
                    <div
                      className={`rounded-4 d-inline-flex align-items-center justify-content-center bg-${group.variant} bg-opacity-10 text-${group.variant}`}
                      style={{ width: '56px', height: '56px' }}
                    >
                      <i className={`bi ${group.icon} fs-3`} />
                    </div>
                    <div>
                      <h2 className="h4 fw-bold text-dark mb-1">{group.title}</h2>
                      <p className="mb-0 text-secondary">Active desk workflow</p>
                    </div>
                  </div>

                  <div className="d-grid gap-2 text-secondary mb-4">
                    {group.items.map((item) => (
                      <div key={item} className="d-flex align-items-start gap-2">
                        <i className={`bi bi-check2-circle text-${group.variant} mt-1`} />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-auto">
                    <Link
                      to={group.path}
                      className={`btn btn-outline-${group.variant} rounded-4 px-4 py-2 fw-semibold`}
                    >
                      Open {group.title}
                    </Link>
                  </div>
                </div>
              </article>
            </div>
          ))}
        </section>
      </div>
    </AppShellLayout>
  );
}

export default EmployeeDashboardPage;
