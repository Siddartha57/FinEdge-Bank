import { apiClient } from 'api/apiClient';
import { API_ENDPOINTS } from 'api/endpoints';

export const dashboardService = {
  getAdminOverview() {
    return apiClient.get(API_ENDPOINTS.admin.overview);
  },

  getEmployeeOverview() {
    return apiClient.get(API_ENDPOINTS.employee.overview);
  },

  getCustomerOverview() {
    return apiClient.get(API_ENDPOINTS.customer.overview);
  },
};
