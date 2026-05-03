import { apiClient } from 'api/apiClient';
import { API_ENDPOINTS } from 'api/endpoints';

const buildBranchQuery = ({ page = 1, pageSize = 5 } = {}) =>
  `?page=${encodeURIComponent(page)}&pageSize=${encodeURIComponent(pageSize)}`;

export const branchService = {
  getBanks(options = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.bankBranch.banks}${buildBranchQuery(options)}`
    );
  },

  getBranchesByBank(bankId, options = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.bankBranch.branchesByBank(bankId)}${buildBranchQuery(options)}`
    );
  },
};
