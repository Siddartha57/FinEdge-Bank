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

export const customerAccountService = {
  openAccount(payload) {
    return apiClient.post(API_ENDPOINTS.account.open, payload);
  },

  getMyAccounts({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.account.myAccounts}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  getBalance(accountId) {
    return apiClient.get(API_ENDPOINTS.account.balance(accountId));
  },

  requestClosure(accountId, payload) {
    return apiClient.post(API_ENDPOINTS.account.requestClosure(accountId), payload, {
      skipUnauthorizedHandler: true,
    });
  },
};
