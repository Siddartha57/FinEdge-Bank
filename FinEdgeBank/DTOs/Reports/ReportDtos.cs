using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.DTOs.Reports
{
    public class AccountStatementEntryDto
    {
        public DateTime TransactionDate { get; set; }
        public string? TransactionType { get; set; }
        public decimal Amount { get; set; }
        public string? Status { get; set; }
        public string? Remarks { get; set; }
        public decimal BalanceAfterTransaction { get; set; }
        public bool IsCredit { get; set; }
    }

    public class AccountStatementDto
    {
        public string? AccountNumber { get; set; }
        public string? AccountType { get; set; }
        public decimal CurrentBalance { get; set; }
        public string? StatementPeriod { get; set; }
        public DateTime GeneratedAt { get; set; }
        public string? CustomerName { get; set; }
        public string? CustomerEmail { get; set; }
        public string? CustomerAddress { get; set; }
        public string? BranchName { get; set; }
        public string? BranchAddress { get; set; }
        public string? IFSCCode { get; set; }
        public PaginatedResponseDto<AccountStatementEntryDto> Transactions { get; set; } = new();
    }

    public class TransactionSummaryDto
    {
        public string? AccountNumber { get; set; }
        public string? Period { get; set; }
        public decimal TotalDeposits { get; set; }
        public decimal TotalWithdrawals { get; set; }
        public decimal TotalTransfers { get; set; }
        public decimal TotalLoanRepayments { get; set; }
        public int TotalTransactionCount { get; set; }
        public int DepositCount { get; set; }
        public int WithdrawalCount { get; set; }
        public int TransferCount { get; set; }
        public int LoanRepaymentCount { get; set; }
    }

    public class LoanReportDto
    {
        public int LoanId { get; set; }
        public string? LoanRefId { get; set; }
        public string? LoanType { get; set; }
        public decimal LoanAmount { get; set; }
        public decimal InterestRate { get; set; }
        public int TenureMonths { get; set; }
        public string? Status { get; set; }
        public decimal EMI { get; set; }
        public int TotalEMIs { get; set; }
        public int PaidEMIs { get; set; }
        public int RemainingEMIs { get; set; }
        public DateTime? NextEMIDueDate { get; set; }
        public decimal TotalAmountPaid { get; set; }
        public decimal TotalAmountRemaining { get; set; }
        public string? AccountNumber { get; set; }
    }

    public class LoanRepaymentHistoryDto
    {
        public int EMINumber { get; set; }
        public DateTime PaymentDate { get; set; }
        public decimal AmountPaid { get; set; }
        public bool IsPaid { get; set; }
        public string? PaymentStatus { get; set; }
    }

    public class AccountRequestReportDto
    {
        public int AccountId { get; set; }
        public string? CustomerName { get; set; }
        public string? Email { get; set; }
        public string? AccountType { get; set; }
        public string? BranchName { get; set; }
        public DateTime RequestDate { get; set; }
        public string? ApprovalStatus { get; set; }
    }

    public class AccountClosureRequestDto
    {
        public int AccountId { get; set; }
        public string? AccountNumber { get; set; }
        public string? CustomerName { get; set; }
        public string? AccountType { get; set; }
        public decimal Balance { get; set; }
        public DateTime? CloseRequestedDate { get; set; }
        public string? BranchName { get; set; }
    }

    public class DailyTransactionSummaryDto
    {
        public DateTime Date { get; set; }
        public decimal TotalDeposits { get; set; }
        public decimal TotalWithdrawals { get; set; }
        public decimal TotalTransfers { get; set; }
        public decimal TotalTransactionAmount { get; set; }
        public int TotalTransactionCount { get; set; }
        public int DepositCount { get; set; }
        public int WithdrawalCount { get; set; }
        public int TransferCount { get; set; }
    }

    public class LoanApplicationReportDto
    {
        public int LoanId { get; set; }
        public string? LoanRefId { get; set; }
        public string? CustomerName { get; set; }
        public string? LoanType { get; set; }
        public decimal RequestedAmount { get; set; }
        public decimal InterestRate { get; set; }
        public int TenureMonths { get; set; }
        public DateTime ApplicationDate { get; set; }
        public string? Status { get; set; }
        public string? RejectionReason { get; set; }
    }

    public class LoanDisbursementReportDto
    {
        public int LoanId { get; set; }
        public string? LoanRefId { get; set; }
        public string? CustomerName { get; set; }
        public string? LoanType { get; set; }
        public decimal DisbursedAmount { get; set; }
        public DateTime? DisbursementDate { get; set; }
        public string? AccountNumber { get; set; }
        public decimal EMI { get; set; }
    }

    public class SystemSummaryDto
    {
        public int TotalUsers { get; set; }
        public int TotalCustomers { get; set; }
        public int TotalEmployees { get; set; }
        public int TotalAdmins { get; set; }
        public int TotalAccounts { get; set; }
        public int ActiveAccounts { get; set; }
        public int InactiveAccounts { get; set; }
        public int PendingAccountRequests { get; set; }
        public int ClosureRequests { get; set; }
        public DateTime GeneratedAt { get; set; }
    }

    public class TransactionOverviewDto
    {
        public decimal TotalDeposits { get; set; }
        public decimal TotalWithdrawals { get; set; }
        public decimal TotalTransfers { get; set; }
        public decimal TotalLoanDisbursements { get; set; }
        public decimal TotalLoanRepayments { get; set; }
        public decimal TotalTransactionVolume { get; set; }
        public int TotalTransactionCount { get; set; }
        public DateTime GeneratedAt { get; set; }
    }

    public class LoanSystemReportDto
    {
        public int TotalLoansApplied { get; set; }
        public int TotalLoansApproved { get; set; }
        public int TotalLoansRejected { get; set; }
        public int TotalLoansDisbursed { get; set; }
        public int TotalLoansPending { get; set; }
        public decimal TotalAmountApplied { get; set; }
        public decimal TotalAmountDisbursed { get; set; }
        public decimal TotalAmountPending { get; set; }
        public DateTime GeneratedAt { get; set; }
    }

    public class BranchActivityDto
    {
        public int BranchId { get; set; }
        public string? BranchRefId { get; set; }
        public string? BranchName { get; set; }
        public string? IFSCCode { get; set; }
        public string? City { get; set; }
        public int TotalAccountsOpened { get; set; }
        public int ActiveAccounts { get; set; }
        public int TotalTransactions { get; set; }
        public decimal TotalTransactionVolume { get; set; }
        public int TotalLoanApplications { get; set; }
    }

    public class FinancialPerformanceReportDto
    {
        public string? RequestedBy { get; set; }
        public DateTime GeneratedAt { get; set; }

        public int TotalAccounts { get; set; }
        public int ActiveAccounts { get; set; }
        public int InactiveAccounts { get; set; }
        public decimal TotalDepositBalance { get; set; }

        public decimal TotalDepositsVolume { get; set; }
        public decimal TotalWithdrawalsVolume { get; set; }
        public decimal TotalTransfersVolume { get; set; }
        public int TotalTransactionCount { get; set; }
        public decimal TotalTransactionVolume { get; set; }

        public int TotalLoansApplied { get; set; }
        public int TotalLoansApproved { get; set; }
        public int TotalLoansDisbursed { get; set; }
        public decimal TotalAmountDisbursed { get; set; }
        public decimal TotalAmountPending { get; set; }
    }
}
