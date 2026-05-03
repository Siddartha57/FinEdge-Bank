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

export const employeeAccountService = {
  getPendingAccounts({
    page = 1,
    pageSize = 5,
    accountType,
    sortBy = 'Balance',
  } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.employee.pendingAccounts}${buildQueryString({
        page,
        pageSize,
        AccountType: accountType,
        SortBy: sortBy,
      })}`
    );
  },

  approveAccount(accountId) {
    return apiClient.put(API_ENDPOINTS.employee.accountApprove(accountId));
  },

  rejectAccount(accountId) {
    return apiClient.put(API_ENDPOINTS.employee.accountReject(accountId));
  },

  getClosureRequests({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.employee.closureRequests}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  closeAccount(accountId) {
    return apiClient.put(API_ENDPOINTS.employee.accountClose(accountId));
  },
};
