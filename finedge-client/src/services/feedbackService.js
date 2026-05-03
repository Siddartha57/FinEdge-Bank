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

export const feedbackService = {
  createFeedback(payload) {
    return apiClient.post(API_ENDPOINTS.feedback.create, payload, {
      skipUnauthorizedHandler: true,
    });
  },

  getRecentFeedbacks({ count = 5 } = {}) {
    return apiClient.get(
      `${API_ENDPOINTS.feedback.recent}${buildQueryString({
        count,
      })}`,
      {
        skipUnauthorizedHandler: true,
      }
    );
  },
};
