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

export const customerLoanService = {
  getLoanTypes() {
    return apiClient.get(API_ENDPOINTS.loan.types);
  },

  applyLoan(payload) {
    return apiClient.post(API_ENDPOINTS.loan.apply, payload);
  },

  getMyLoans({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.loan.myLoans}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  getLoanRepayments(loanId, { page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.loan.repayments(loanId)}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  payEmi(loanId, emiNumber, payload) {
    return apiClient.post(API_ENDPOINTS.loan.payEmi(loanId, emiNumber), payload, {
      skipUnauthorizedHandler: true,
    });
  },

  getLoanSummary(loanId) {
    return apiClient.get(API_ENDPOINTS.loan.summary(loanId));
  },
};
