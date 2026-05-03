import { apiClient } from 'api/apiClient';
import { API_ENDPOINTS } from 'api/endpoints';

export const employeeTransactionService = {
  verifyWithdrawalToken(token) {
    return apiClient.get(API_ENDPOINTS.transaction.verifyWithdrawalToken(token));
  },

  disburseWithdrawal(token) {
    return apiClient.post(API_ENDPOINTS.transaction.disburseWithdrawal(token));
  },

  depositMoney(payload) {
    return apiClient.post(API_ENDPOINTS.transaction.deposit, payload);
  },
};
