import { useEffect, useState } from 'react';
import AppShellLayout from 'layouts/AppShellLayout';
import { reportService } from 'services/reportService';
import {
  formatCompactNumber,
  formatCurrency,
  formatNumber,
} from 'utils/formatters';

const topCardThemes = [
  {
    cardClass: 'bg-info bg-gradient',
    icon: 'bi-currency-rupee',
  },
  {
    cardClass: 'bg-success bg-gradient',
    icon: 'bi-graph-up-arrow',
  },
  {
    cardClass: 'bg-warning bg-gradient',
    icon: 'bi-currency-rupee',
  },
  {
    cardClass: 'bg-danger bg-gradient',
    icon: 'bi-people',
  },
];

const summaryCardThemes = [
  {
    iconShellClass: 'bg-info bg-opacity-10 text-info',
    progressClass: 'bg-info',
    icon: 'bi-people',
  },
  {
    iconShellClass: 'bg-primary bg-opacity-10 text-primary',
    progressClass: 'bg-primary',
    icon: 'bi-person-badge',
  },
  {
    iconShellClass: 'bg-success bg-opacity-10 text-success',
    progressClass: 'bg-success',
    icon: 'bi-building',
  },
];

const branchThemes = [
  { color: 'var(--bs-info)', textClass: 'text-info' },
  { color: 'var(--bs-primary)', textClass: 'text-primary' },
  { color: 'var(--bs-success)', textClass: 'text-success' },
  { color: 'var(--bs-warning)', textClass: 'text-warning' },
  { color: 'var(--bs-danger)', textClass: 'text-danger' },
  { color: 'var(--bs-indigo, #6610f2)', textClass: 'text-primary' },
];

function AdminDashboardPage() {
  const [dashboardState, setDashboardState] = useState({
    isLoading: true,
    errorMessage: '',
    data: null,
  });

  useEffect(() => {
    let isMounted = true;

    const loadDashboard = async () => {
      try {
        const [systemSummary, transactionOverview, loanSystemReport, branchActivity] =
          await Promise.all([
            reportService.getSystemSummary(),
            reportService.getTransactionOverview(),
            reportService.getLoanSystemReport(),
            reportService.getBranchActivity(),
          ]);

        if (!isMounted) {
          return;
        }

        setDashboardState({
          isLoading: false,
          errorMessage: '',
          data: {
            systemSummary,
            transactionOverview,
            loanSystemReport,
            branchActivity,
          },
        });
      } catch (error) {
        if (!isMounted) {
          return;
        }

        setDashboardState({
          isLoading: false,
          errorMessage: error.message || 'Unable to load the admin dashboard.',
          data: null,
        });
      }
    };

    loadDashboard();

    return () => {
      isMounted = false;
    };
  }, []);

  const { isLoading, errorMessage, data } = dashboardState;

  const topCards = data
    ? [
        {
          label: 'Total Bank Deposits',
          value: formatCurrency(data.transactionOverview.totalDeposits),
          note: `${formatNumber(data.transactionOverview.totalTransactionCount)} total transactions`,
        },
        {
          label: 'Total Loans Disbursed',
          value: formatCurrency(data.loanSystemReport.totalAmountDisbursed),
          note: `${formatNumber(data.loanSystemReport.totalLoansDisbursed)} loans disbursed`,
        },
        {
          label: 'Total Transaction Volume',
          value: formatCurrency(data.transactionOverview.totalTransactionVolume),
          note: `${formatCurrency(data.transactionOverview.totalTransfers)} in transfers`,
        },
        {
          label: 'Total Users',
          value: formatCompactNumber(data.systemSummary.totalUsers),
          note: `${formatNumber(data.systemSummary.totalCustomers)} customers, ${formatNumber(
            data.systemSummary.totalEmployees
          )} employees`,
        },
      ]
    : [];

  const branchCount = data?.branchActivity?.length || 0;
  const activeBranchCount =
    data?.branchActivity?.filter((branch) => branch.activeAccounts > 0).length || 0;

  const summaryCards = data
    ? [
        {
          label: 'Total Customers',
          value: formatNumber(data.systemSummary.totalCustomers),
          progress:
            (data.systemSummary.totalCustomers / Math.max(data.systemSummary.totalUsers, 1)) * 100,
        },
        {
          label: 'Total Employees',
          value: formatNumber(data.systemSummary.totalEmployees),
          progress:
            (data.systemSummary.totalEmployees / Math.max(data.systemSummary.totalUsers, 1)) * 100,
        },
        {
          label: 'Total Branches',
          value: formatNumber(branchCount),
          progress: (activeBranchCount / Math.max(branchCount, 1)) * 100,
        },
      ]
    : [];

  const accountHealth = data
    ? [
        {
          label: 'Active Accounts',
          value: data.systemSummary.activeAccounts,
          progressClass: 'bg-success',
        },
        {
          label: 'Inactive Accounts',
          value: data.systemSummary.inactiveAccounts,
          progressClass: 'bg-danger',
        },
        {
          label: 'Pending Requests',
          value: data.systemSummary.pendingAccountRequests,
          progressClass: 'bg-warning',
        },
        {
          label: 'Closure Requests',
          value: data.systemSummary.closureRequests,
          progressClass: 'bg-primary',
        },
      ]
    : [];

  const loanStatus = data
    ? [
        {
          label: 'Applied',
          value: data.loanSystemReport.totalLoansApplied,
          variant: 'info',
        },
        {
          label: 'Approved',
          value: data.loanSystemReport.totalLoansApproved,
          variant: 'success',
        },
        {
          label: 'Rejected',
          value: data.loanSystemReport.totalLoansRejected,
          variant: 'danger',
        },
        {
          label: 'Pending',
          value: data.loanSystemReport.totalLoansPending,
          variant: 'warning',
        },
      ]
    : [];

  const transactionMix = data
    ? [
        {
          label: 'Deposits',
          value: Number(data.transactionOverview.totalDeposits || 0),
          variant: 'info',
        },
        {
          label: 'Withdrawals',
          value: Number(data.transactionOverview.totalWithdrawals || 0),
          variant: 'primary',
        },
        {
          label: 'Transfers',
          value: Number(data.transactionOverview.totalTransfers || 0),
          variant: 'success',
        },
        {
          label: 'Loan Disbursements',
          value: Number(data.transactionOverview.totalLoanDisbursements || 0),
          variant: 'warning',
        },
        {
          label: 'Loan Repayments',
          value: Number(data.transactionOverview.totalLoanRepayments || 0),
          variant: 'primary',
        },
      ]
    : [];

  const transactionMixTotal = Math.max(
    transactionMix.reduce((sum, item) => sum + item.value, 0),
    1
  );

  const distributionTotal = data?.branchActivity?.reduce(
    (sum, branch) => sum + Number(branch.totalAccountsOpened || 0),
    0
  );

  const distributionSlices =
    data?.branchActivity?.map((branch, index) => {
      const percentage =
        (Number(branch.totalAccountsOpened || 0) / Math.max(distributionTotal || 0, 1)) * 100;
      const theme = branchThemes[index % branchThemes.length];

      return {
        label: branch.branchName,
        value: percentage,
        color: theme.color,
        textClass: theme.textClass,
      };
    }) || [];

  const pieGradient = distributionSlices.length
    ? `conic-gradient(${distributionSlices
        .reduce(
          (accumulator, slice) => {
            const start = accumulator.offset;
            const end = start + slice.value;
            accumulator.parts.push(`${slice.color} ${start}% ${end}%`);
            accumulator.offset = end;
            return accumulator;
          },
          { offset: 0, parts: [] }
        )
        .parts.join(', ')})`
    : 'conic-gradient(#E5EAF4 0% 100%)';

  const branchSnapshot = data
    ? [
        {
          label: 'Top by Volume',
          branch: [...data.branchActivity].sort(
            (a, b) => b.totalTransactionVolume - a.totalTransactionVolume
          )[0],
          metricLabel: 'Transaction Volume',
          formatter: formatCurrency,
          valueKey: 'totalTransactionVolume',
          icon: 'bi-graph-up-arrow',
          variant: 'info',
        },
        {
          label: 'Top by Accounts',
          branch: [...data.branchActivity].sort(
            (a, b) => b.totalAccountsOpened - a.totalAccountsOpened
          )[0],
          metricLabel: 'Accounts Opened',
          formatter: formatNumber,
          valueKey: 'totalAccountsOpened',
          icon: 'bi-building',
          variant: 'success',
        },
        {
          label: 'Top by Loans',
          branch: [...data.branchActivity].sort(
            (a, b) => b.totalLoanApplications - a.totalLoanApplications
          )[0],
          metricLabel: 'Loan Applications',
          formatter: formatNumber,
          valueKey: 'totalLoanApplications',
          icon: 'bi-bank',
          variant: 'warning',
        },
      ]
    : [];

  return (
    <AppShellLayout>
      {isLoading ? (
        <div className="d-flex align-items-center justify-content-center rounded-4 bg-white shadow-sm border py-5">
          <div className="text-center">
            <div className="spinner-border text-primary mb-3" role="status" />
            <p className="mb-0 fw-medium text-secondary">Loading admin dashboard...</p>
          </div>
        </div>
      ) : errorMessage ? (
        <div className="alert alert-danger border-0 rounded-4 shadow-sm py-4 px-4">
          <h2 className="h4 fw-bold mb-2">Unable to load dashboard</h2>
          <p className="mb-0">{errorMessage}</p>
        </div>
      ) : (
        <div className="d-grid gap-4">
          <section className="d-none">
            <div className="row g-4 align-items-end">
              <div className="col-12 col-xl-7">
                <div className="small text-uppercase fw-semibold text-info mb-2">Global Customer Search</div>
                <h2 className="fw-bold text-dark mb-2">Open Customer 360° Overview</h2>
                <p className="mb-0 text-secondary">
                  Search by customer ID, email, phone, Aadhaar, PAN, or account number from the admin dashboard.
                </p>
              </div>
              <div className="col-12 col-xl-5">
                <div />
              </div>
            </div>
          </section>

          <section className="row g-4">
            {topCards.map((card, index) => (
              <div className="col-12 col-sm-6 col-xxl-3" key={card.label}>
                <article
                  className={`text-white rounded-4 shadow-sm h-100 d-flex flex-column justify-content-between p-4 ${topCardThemes[index].cardClass}`}
                  style={{ minHeight: '184px' }}
                >
                  <div className="d-flex align-items-start justify-content-between">
                    <i className={`bi ${topCardThemes[index].icon} display-6`} />
                    <i className="bi bi-arrow-up-right fs-4" />
                  </div>
                  <div>
                    <div className="fw-medium opacity-90 mb-2 fs-5">{card.label}</div>
                    <div className="fw-bold mb-2 display-6">{card.value}</div>
                    <div className="opacity-90 small">{card.note}</div>
                  </div>
                </article>
              </div>
            ))}
          </section>

          <section className="row g-4">
            {summaryCards.map((card, index) => (
              <div className="col-12 col-lg-4" key={card.label}>
                <article className="bg-white rounded-4 shadow-sm border h-100 p-4">
                  <div className="d-flex align-items-center gap-3 mb-3">
                    <div
                      className={`rounded-4 d-inline-flex align-items-center justify-content-center p-3 ${summaryCardThemes[index].iconShellClass}`}
                    >
                      <i className={`bi ${summaryCardThemes[index].icon} fs-3`} />
                    </div>
                    <div>
                      <div className="text-secondary fs-6">{card.label}</div>
                      <div className="fw-bold text-dark display-6">{card.value}</div>
                    </div>
                  </div>
                  <div className="progress rounded-pill" style={{ height: '10px' }}>
                    <div
                      className={`progress-bar border-0 rounded-pill ${summaryCardThemes[index].progressClass}`}
                      role="progressbar"
                      style={{ width: `${Math.max(8, Math.min(card.progress, 100))}%` }}
                    />
                  </div>
                </article>
              </div>
            ))}
          </section>

          <section className="row g-4 align-items-stretch">
            <div className="col-12 col-xl-8">
              <article className="bg-white rounded-4 shadow-sm border h-100 p-4">
                <h2 className="fw-bold mb-4 text-dark">Operational Insights</h2>

                <div className="row g-4 align-items-stretch">
                  <div className="col-12 col-lg-6 d-flex">
                    <div className="w-100 rounded-4 border bg-body-tertiary h-100 p-4">
                      <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
                        <h3 className="h5 fw-bold mb-0 text-dark">Accounts Health</h3>
                        <span className="text-nowrap text-secondary small">
                          {formatNumber(data.systemSummary.totalAccounts)} total
                        </span>
                      </div>
                      <div className="d-grid gap-3">
                        {accountHealth.map((item) => (
                          <div key={item.label}>
                            <div className="d-flex align-items-center justify-content-between mb-2">
                              <span className="fw-medium text-secondary">{item.label}</span>
                              <span className="fw-bold text-dark">{formatNumber(item.value)}</span>
                            </div>
                            <div className="progress rounded-pill" style={{ height: '12px' }}>
                              <div
                                className={`progress-bar rounded-pill ${item.progressClass}`}
                                style={{
                                  width: `${Math.max(
                                    (item.value / Math.max(data.systemSummary.totalAccounts, 1)) *
                                      100,
                                    item.value > 0 ? 8 : 0
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="col-12 col-lg-6 d-flex">
                    <div className="w-100 rounded-4 border bg-body-tertiary h-100 p-4">
                      <div className="d-flex align-items-center justify-content-between gap-3 mb-3">
                        <h3 className="h5 fw-bold mb-0 text-dark">Loan Status Breakdown</h3>
                        <span className="text-nowrap text-secondary small">
                          {formatCurrency(data.loanSystemReport.totalAmountApplied)} applied
                        </span>
                      </div>
                      <div className="row g-3">
                        {loanStatus.map((item) => (
                          <div className="col-6" key={item.label}>
                            <div
                              className={`rounded-4 h-100 p-3 bg-white border border-${item.variant} border-opacity-25`}
                            >
                              <div className={`small text-uppercase fw-semibold mb-2 text-${item.variant}`}>
                                {item.label}
                              </div>
                              <div className="fw-bold text-dark display-6">
                                {formatNumber(item.value)}
                              </div>
                            </div>
                          </div>
                        ))}
                        <div className="col-12">
                          <div className="rounded-4 p-3 bg-white border">
                            <div className="d-flex align-items-center justify-content-between">
                              <span className="fw-medium text-secondary">
                                Total Amount Disbursed
                              </span>
                              <span className="fw-bold text-dark">
                                {formatCurrency(data.loanSystemReport.totalAmountDisbursed)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            </div>

            <div className="col-12 col-xl-4">
              <article className="bg-white rounded-4 shadow-sm border h-100 p-4">
                <h2 className="fw-bold mb-4 text-dark">Transaction Mix</h2>

                <div className="d-grid gap-3">
                  {transactionMix.map((item) => (
                    <div className="rounded-4 border p-3 bg-body-tertiary" key={item.label}>
                      <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                        <div className="d-flex align-items-center gap-2">
                          <i className={`bi bi-circle-fill small text-${item.variant}`} />
                          <span className="fw-medium text-dark">{item.label}</span>
                        </div>
                        <span className="fw-bold text-dark">{formatCurrency(item.value)}</span>
                      </div>
                      <div className="progress rounded-pill" style={{ height: '10px' }}>
                        <div
                          className={`progress-bar rounded-pill bg-${item.variant}`}
                          style={{
                            width: `${Math.max(
                              (item.value / transactionMixTotal) * 100,
                              item.value > 0 ? 5 : 0
                            )}%`,
                          }}
                        />
                      </div>
                      <div className={`pt-2 text-end small text-${item.variant}`}>
                        {((item.value / transactionMixTotal) * 100).toFixed(1)}%
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </section>

          <section className="row g-4 align-items-stretch">
            <div className="col-12 col-xl-8">
              <article className="bg-white rounded-4 shadow-sm border h-100 p-4">
                <h2 className="fw-bold mb-4 text-dark">Branch Performance Snapshot</h2>

                <div className="row g-4">
                  {branchSnapshot.map((item) => (
                    <div className="col-12 col-md-4" key={item.label}>
                      <div className="rounded-4 h-100 p-4 bg-body-tertiary border">
                        <div
                          className={`rounded-4 d-inline-flex align-items-center justify-content-center p-3 mb-3 bg-${item.variant} bg-opacity-10 text-${item.variant}`}
                        >
                          <i className={`bi ${item.icon} fs-3`} />
                        </div>
                        <div className={`small text-uppercase fw-semibold mb-2 text-${item.variant}`}>
                          {item.label}
                        </div>
                        <div className="fw-bold mb-2 fs-4 text-dark">
                          {item.branch?.branchName || 'N/A'}
                        </div>
                        <div className="text-secondary">{item.branch?.city || 'No city data'}</div>
                        <div className="pt-3 fw-semibold text-dark">
                          {item.metricLabel}:{' '}
                          {item.branch ? item.formatter(item.branch[item.valueKey]) : '-'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </div>

            <div className="col-12 col-xl-4">
              <article className="bg-white rounded-4 shadow-sm border h-100 p-4">
                <h2 className="fw-bold mb-4 text-dark">Account Distribution</h2>

                <div className="d-flex align-items-center justify-content-center py-4" style={{ minHeight: '300px' }}>
                  <div
                    className="rounded-circle"
                    style={{
                      width: '150px',
                      height: '150px',
                      background: pieGradient,
                    }}
                  />
                </div>

                <div className="d-grid gap-3">
                  {distributionSlices.map((slice) => (
                    <div
                      className="d-flex align-items-center justify-content-between"
                      key={slice.label}
                    >
                      <div className="d-flex align-items-center gap-2">
                        <i className={`bi bi-circle-fill small ${slice.textClass}`} />
                        <span className={slice.textClass}>{slice.label}</span>
                      </div>
                      <span className={`${slice.textClass} fw-medium`}>
                        {slice.value.toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            </div>
          </section>

        </div>
      )}
    </AppShellLayout>
  );
}

export default AdminDashboardPage;
