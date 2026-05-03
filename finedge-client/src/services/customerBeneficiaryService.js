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

export const customerBeneficiaryService = {
  getMyBeneficiaries({ page = 1, pageSize = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.beneficiary.myBeneficiaries}${buildQueryString({
        page,
        pageSize,
      })}`
    );
  },

  addBeneficiary(payload) {
    return apiClient.post(API_ENDPOINTS.beneficiary.add, payload, {
      skipUnauthorizedHandler: true,
    });
  },

  deleteBeneficiary(beneficiaryId) {
    return apiClient.delete(API_ENDPOINTS.beneficiary.delete(beneficiaryId), {
      skipUnauthorizedHandler: true,
    });
  },
};
