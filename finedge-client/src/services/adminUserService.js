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

export const adminUserService = {
  createEmployee(payload) {
    return apiClient.post(API_ENDPOINTS.admin.createEmployee, payload);
  },

  getEmployees({ page = 1, pageSize = 5, isActive } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.admin.employees}${buildQueryString({
        page,
        pageSize,
        IsActive: typeof isActive === 'boolean' ? isActive : undefined,
      })}`
    );
  },

  toggleEmployeeStatus(userId) {
    return apiClient.put(API_ENDPOINTS.admin.employeeStatus(userId));
  },

  getCustomers({ page = 1, pageSize = 5, isActive, sortBy, sortDescending } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.admin.customers}${buildQueryString({
        page,
        pageSize,
        IsActive: typeof isActive === 'boolean' ? isActive : undefined,
        SortBy: sortBy,
        SortDescending: typeof sortDescending === 'boolean' ? sortDescending : undefined,
      })}`
    );
  },

  getCustomerDetails(userId) {
    return apiClient.get(API_ENDPOINTS.admin.customerDetails(userId));
  },

  getComprehensiveCustomerDetails(
    userId,
    {
      page = 1,
      pageSize = 10,
      sortBy = 'date',
      sortDescending = true,
      fromDate,
      toDate,
    } = {}
  ) {
    return apiClient.get(
      `${API_ENDPOINTS.admin.customerComprehensive(userId)}${buildQueryString({
        Page: page,
        PageSize: pageSize,
        SortBy: sortBy,
        SortDescending: typeof sortDescending === 'boolean' ? sortDescending : undefined,
        FromDate: fromDate,
        ToDate: toDate,
      })}`
    );
  },

  toggleCustomerStatus(userId) {
    return apiClient.put(API_ENDPOINTS.admin.customerStatus(userId));
  },
};
