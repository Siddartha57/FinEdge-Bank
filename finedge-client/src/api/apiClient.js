import axios from 'axios';

import { ENV } from 'config/env';
import { tokenService } from 'services/tokenService';

let unauthorizedHandler = null;

const isFormData = (value) => typeof FormData !== 'undefined' && value instanceof FormData;

const buildUrl = (endpoint) =>
  endpoint.startsWith('http') ? endpoint : `${ENV.apiBaseUrl}${endpoint}`;

const buildHeaders = (body, customHeaders = {}) => {
  const headers = {
    Accept: 'application/json',
    ...customHeaders,
  };

  if (body !== undefined && !isFormData(body)) {
    headers['Content-Type'] = 'application/json';
  }

  const accessToken = tokenService.getAccessToken();
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  return headers;
};

const request = async (endpoint, options = {}) => {
  const { body, headers, method = 'GET', skipUnauthorizedHandler = false, ...rest } = options;

  try {
    const response = await axios({
      url: buildUrl(endpoint),
      method,
      headers: buildHeaders(body, headers),
      data: body,
      timeout: ENV.apiTimeoutMs,
      ...rest,
    });

    return response.status === 204 ? null : response.data ?? null;
  } catch (error) {
    if (error.code === 'ECONNABORTED') {
      throw new Error(
        `The request took longer than expected and timed out after ${Math.round(
          ENV.apiTimeoutMs / 1000
        )} seconds. Please try again.`
      );
    }

    const status = error.response?.status;
    const details = error.response?.data;
    const message =
      details?.message || details?.title || `Request failed with status ${status || 'unknown'}.`;
    const normalizedError = new Error(message);

    normalizedError.status = status;
    normalizedError.details = details;

    if (status === 401 && !skipUnauthorizedHandler && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }

    throw normalizedError;
  }
};

export const registerUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler;

  return () => {
    if (unauthorizedHandler === handler) {
      unauthorizedHandler = null;
    }
  };
};

export const apiClient = {
  get(endpoint, options = {}) {
    return request(endpoint, { ...options, method: 'GET' });
  },

  post(endpoint, body, options = {}) {
    return request(endpoint, { ...options, method: 'POST', body });
  },

  put(endpoint, body, options = {}) {
    return request(endpoint, { ...options, method: 'PUT', body });
  },

  patch(endpoint, body, options = {}) {
    return request(endpoint, { ...options, method: 'PATCH', body });
  },

  delete(endpoint, options = {}) {
    return request(endpoint, { ...options, method: 'DELETE' });
  },
};
