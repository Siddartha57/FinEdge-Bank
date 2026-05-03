import { apiClient } from 'api/apiClient';
import { API_ENDPOINTS } from 'api/endpoints';

const buildQueryString = (params = {}) => {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') {
      return;
    }

    searchParams.append(key, value);
  });

  const query = searchParams.toString();
  return query ? `?${query}` : '';
};

export const reportService = {
  getSystemSummary() {
    return apiClient.get(API_ENDPOINTS.reports.systemSummary);
  },

  getTransactionOverview() {
    return apiClient.get(API_ENDPOINTS.reports.transactionOverview);
  },

  getLoanSystemReport() {
    return apiClient.get(API_ENDPOINTS.reports.loanSystemReport);
  },

  getBranchActivity() {
    return apiClient.get(API_ENDPOINTS.reports.branchActivity);
  },

  getAccountTransactionsReport({ accountId, page = 1, pageSize = 10 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.reports.accountTransactions}${buildQueryString({
        accountId,
        page,
        pageSize,
      })}`
    );
  },

  getCustomerAccountStatement({
    accountId,
    period,
    fromDate,
    toDate,
    page = 1,
    pageSize = 10,
  } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.reports.accountStatement}${buildQueryString({
        accountId,
        period,
        fromDate,
        toDate,
        page,
        pageSize,
      })}`
    );
  },

  getCustomerTransactionSummary({ accountId } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.reports.transactionSummary}${buildQueryString({
        accountId,
      })}`
    );
  },

  downloadCustomerStatement({ accountId, period, fromDate, toDate } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.reports.downloadStatement}${buildQueryString({
        accountId,
        period,
        fromDate,
        toDate,
      })}`,
      {
        responseType: 'blob',
      }
    );
  },

  emailCustomerStatement({ accountId, period, fromDate, toDate } = {}) {
    return apiClient.post(
      `${API_ENDPOINTS.reports.emailStatement}${buildQueryString({
        accountId,
        period,
        fromDate,
        toDate,
      })}`
    );
  },

  getDailyTransactionsReport(date) {
    return apiClient.get(
      `${API_ENDPOINTS.reports.dailyTransactions}${buildQueryString({
        date,
      })}`
    );
  },

  getLoanDisbursementReport({ page = 1, pageSize = 10 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.reports.loanDisbursements}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  downloadEmployeeFinancialPerformanceReport() {
    return apiClient.get(API_ENDPOINTS.employee.financialPerformanceReport, {
      responseType: 'blob',
      headers: {
        Accept: 'application/pdf',
      },
    });
  },

  getAdminAccounts({ page = 1, pageSize = 5, sortBy = 'Balance' } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.admin.accounts}${buildQueryString({
        page,
        pageSize,
        SortBy: sortBy,
      })}`
    );
  },

  getAdminTransactions({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.admin.transactions}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  getAdminLoans({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.admin.loans}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  getAuditLogs(page = 1, pageSize = 5) {
    return apiClient.get(
      `${API_ENDPOINTS.admin.auditLogs}?page=${encodeURIComponent(page)}&pageSize=${encodeURIComponent(pageSize)}`
    );
  },
};
