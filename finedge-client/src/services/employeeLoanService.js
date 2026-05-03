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

export const employeeLoanService = {
  getPendingLoans({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.employee.pendingLoans}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  approveLoan({ loanId, isApproved, remarks }) {
    return apiClient.post(API_ENDPOINTS.employee.approveLoan, {
      loanId,
      isApproved,
      remarks,
    });
  },

  disburseLoan(loanId) {
    return apiClient.post(API_ENDPOINTS.employee.disburseLoan(loanId));
  },

  getAllLoans({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.employee.allLoans}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  getLoanDetail(loanId) {
    return apiClient.get(API_ENDPOINTS.employee.loanDetail(loanId));
  },

  getCustomerLoans(customerId, { page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.employee.customerLoans(customerId)}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  getLoanFinancialSummary(loanId) {
    return apiClient.get(API_ENDPOINTS.employee.loanFinancialSummary(loanId));
  },
};
