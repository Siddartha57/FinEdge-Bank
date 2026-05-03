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

export const customerTransactionService = {
  createWithdrawalRequest(payload) {
    return apiClient.post(API_ENDPOINTS.transaction.withdrawalRequest, payload, {
      skipUnauthorizedHandler: true,
    });
  },

  getMyWithdrawalRequests({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.transaction.myWithdrawalRequests}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  selfTransfer(payload) {
    return apiClient.post(API_ENDPOINTS.transaction.selfTransfer, payload, {
      skipUnauthorizedHandler: true,
    });
  },

  beneficiaryTransfer(payload) {
    return apiClient.post(API_ENDPOINTS.transaction.beneficiaryTransfer, payload, {
      skipUnauthorizedHandler: true,
    });
  },

  getTransactionHistory({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.transaction.history}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  accountTransfer(payload) {
    return apiClient.post(API_ENDPOINTS.transaction.accountTransfer, payload, {
      skipUnauthorizedHandler: true,
    });
  },
};
