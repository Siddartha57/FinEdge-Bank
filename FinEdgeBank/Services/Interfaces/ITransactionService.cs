using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.Services.Interfaces
{
    public interface ITransactionService
    {
        // Withdrawal (token-based)
        Task<WithdrawalReceiptDto> InitiateWithdrawalAsync(int userId, WithdrawalRequestDto dto);
        Task<List<WithdrawalReceiptDto>> GetMyWithdrawalRequestsAsync(int userId, BaseFilterDto filter);
        Task<WithdrawalReceiptDto> VerifyWithdrawalTokenAsync(string token);
        Task<TransactionResponseDto> DisburseWithdrawalAsync(int employeeUserId, string token);

        // Deposit (employee-only)
        Task<TransactionResponseDto> ProcessDepositAsync(int employeeUserId, DepositRequestDto dto);

        // Transfers (customer)
        Task<TransactionResponseDto> SelfTransferAsync(int userId, TransferDto dto);
        Task<TransactionResponseDto> BeneficiaryTransferAsync(int userId, TransferDto dto);
        Task<TransactionResponseDto> AccountTransferAsync(int userId, AccountTransferDto dto);

        // History
        Task<List<TransactionResponseDto>> GetTransactionHistoryAsync(int userId, TransactionFilterDto filter);
    }
}
