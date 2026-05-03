using FinEdgeBank.DTOs.Reports;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IReportService
    {
        // ── Customer Reports ──
        Task<AccountStatementDto> GetAccountStatementAsync(int userId, int accountId, string period, DateTime? fromDate = null, DateTime? toDate = null, int page = 1, int pageSize = 10);
        Task<TransactionSummaryDto> GetTransactionSummaryAsync(int userId, int accountId);
        Task<List<LoanReportDto>> GetLoanReportAsync(int userId);
        Task<List<LoanRepaymentHistoryDto>> GetLoanRepaymentHistoryAsync(int userId, int loanId);

        // ── Employee Reports ──
        Task<List<AccountRequestReportDto>> GetAccountRequestsReportAsync(string? status = null);
        Task<List<AccountClosureRequestDto>> GetAccountClosureRequestsAsync();
        Task<AccountStatementDto> GetAccountTransactionsReportAsync(int accountId, string? transactionType = null, int page = 1, int pageSize = 10);
        Task<DailyTransactionSummaryDto> GetDailyTransactionSummaryAsync(DateTime? date = null);
        Task<List<LoanApplicationReportDto>> GetLoanApplicationsReportAsync(string? status = null);
        Task<List<LoanDisbursementReportDto>> GetLoanDisbursementReportAsync();

        // ── Admin Reports ──
        Task<SystemSummaryDto> GetSystemSummaryAsync();
        Task<TransactionOverviewDto> GetTransactionOverviewAsync();
        Task<LoanSystemReportDto> GetLoanSystemReportAsync();
        Task<List<BranchActivityDto>> GetBranchActivityReportAsync();
        Task<FinancialPerformanceReportDto> GetFinancialPerformanceReportDataAsync(string requestedByEmployeeName);
    }
}
