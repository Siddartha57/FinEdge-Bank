using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Loan;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IEmployeeService
    {
        // Account Operations
        Task<List<PendingAccountDetailDto>> GetPendingAccountsAsync(AccountFilterDto filter);
        Task<string> ApproveAccountAsync(int accountId, int empUserId);
        Task<string> RejectAccountAsync(int accountId, int empUserId);
        Task<List<AccountResponseDto>> GetClosureRequestsAsync(AccountFilterDto filter);
        Task<string> ProcessAccountClosureAsync(int accountId, int empUserId);

        // Loan Operations
        Task<List<LoanResponseDto>> GetPendingLoansAsync(LoanFilterDto filter);
        Task<string> ApproveLoanAsync(int empUserId, LoanApprovalDto dto);
        Task<LoanResponseDto> DisburseLoanAsync(int empUserId, int loanId);

        // Loan Viewing
        Task<List<LoanResponseDto>> GetAllLoansAsync(LoanFilterDto filter);
        Task<object> GetLoanDetailAsync(int loanId);
        Task<List<LoanResponseDto>> GetCustomerLoansAsync(int customerId, LoanFilterDto filter);
        Task<object> GetCustomerFinancialSummaryAsync(int loanId);
    }
}
