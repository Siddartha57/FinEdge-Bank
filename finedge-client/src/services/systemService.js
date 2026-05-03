import { apiClient } from 'api/apiClient';
import { API_ENDPOINTS } from 'api/endpoints';

const looksLikeReferenceId = (value = '') => /[A-Za-z]/.test(String(value).trim());

const normalizeNumericId = (value) => {
  const numericValue = Number(String(value).trim());
  return Number.isInteger(numericValue) && numericValue > 0 ? numericValue : null;
};

export const systemService = {
  resolveReference(referenceId) {
    return apiClient.get(API_ENDPOINTS.system.resolveReference(referenceId));
  },

  async resolveInternalId(inputValue) {
    const normalizedValue = String(inputValue || '').trim();

    if (!normalizedValue) {
      throw new Error('Invalid Reference ID provided.');
    }

    if (!looksLikeReferenceId(normalizedValue)) {
      const numericId = normalizeNumericId(normalizedValue);

      if (!numericId) {
        throw new Error('Invalid Reference ID provided.');
      }

      return numericId;
    }

    try {
      const response = await this.resolveReference(normalizedValue);
      return response?.internalId ?? null;
    } catch (error) {
      if (error.status === 404) {
        throw new Error('Invalid Reference ID provided.');
      }

      throw error;
    }
  },
};
