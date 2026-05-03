import { apiClient } from 'api/apiClient';
import { API_ENDPOINTS } from 'api/endpoints';

export const profileService = {
  getProfile() {
    return apiClient.get(API_ENDPOINTS.profile.details);
  },

  updateProfile(payload) {
    return apiClient.put(API_ENDPOINTS.profile.details, payload);
  },

  changePassword(payload) {
    return apiClient.put(API_ENDPOINTS.profile.changePassword, payload, {
      skipUnauthorizedHandler: true,
    });
  },
};
