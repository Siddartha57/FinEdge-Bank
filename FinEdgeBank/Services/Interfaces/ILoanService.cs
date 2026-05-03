using FinEdgeBank.DTOs.Loan;

namespace FinEdgeBank.Services.Interfaces
{
    public interface ILoanService
    {
        // Customer-facing
        Task<List<LoanTypeDto>> GetLoanTypesAsync();
        Task<LoanResponseDto> ApplyForLoanAsync(int userId, LoanApplyDto dto);
        Task<List<LoanResponseDto>> GetMyLoansAsync(int userId, LoanFilterDto filter);
        Task<List<LoanRepaymentDto>> GetLoanRepaymentScheduleAsync(int userId, int loanId);
        Task<LoanRepaymentDto> PayEmiAsync(int userId, int loanId, int emiNumber, string password);
        Task<object> GetLoanSummaryAsync(int userId, int loanId);
    }
}
