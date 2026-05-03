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

export const staffService = {
  getCustomerOverview(searchTerm, { page = 1, pageSize = 10 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.staff.customerOverview(searchTerm)}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },
};
