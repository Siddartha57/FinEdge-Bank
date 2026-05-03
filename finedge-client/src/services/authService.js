import { apiClient } from 'api/apiClient';
import { API_ENDPOINTS } from 'api/endpoints';
import { buildUserFromToken } from 'utils/jwt';

const normalizeAuthResponse = (response = {}) => {
  const accessToken = response.accessToken || response.token || response.jwtToken;

  if (!accessToken) {
    throw new Error('Authentication response did not include an access token.');
  }

  const fallbackUser = response.user || {
    id: response.userId,
    name: response.fullName,
    email: response.email,
    roles: response.role ? [response.role] : [],
    customerRefId: response.customerRefId || '',
  };

  return {
    accessToken,
    refreshToken: response.refreshToken || '',
    user: buildUserFromToken(accessToken, fallbackUser),
  };
};

export const authService = {
  async login(credentials) {
    const response = await apiClient.post(API_ENDPOINTS.auth.login, {
      email: credentials.email,
      password: credentials.password,
    });

    return normalizeAuthResponse(response);
  },

  async register(payload) {
    return apiClient.post(API_ENDPOINTS.auth.register, payload, {
      skipUnauthorizedHandler: true,
    });
  },

  async forgotPassword(payload) {
    return apiClient.post(
      API_ENDPOINTS.auth.forgotPassword,
      {
        email: payload.email,
      },
      {
        skipUnauthorizedHandler: true,
      }
    );
  },

  async resetPassword(payload) {
    return apiClient.post(
      API_ENDPOINTS.auth.resetPassword,
      {
        email: payload.email,
        otp: payload.otp,
        newPassword: payload.newPassword,
      },
      {
        skipUnauthorizedHandler: true,
      }
    );
  },

  async refreshSession(refreshToken) {
    const response = await apiClient.post(API_ENDPOINTS.auth.refresh, { refreshToken });
    return normalizeAuthResponse(response);
  },

  async logout(refreshToken) {
    try {
      await apiClient.post(API_ENDPOINTS.auth.logout, undefined, {
        skipUnauthorizedHandler: true,
      });
    } catch {
      // Token cleanup still happens locally even if the API rejects logout.
    }
  },
};
