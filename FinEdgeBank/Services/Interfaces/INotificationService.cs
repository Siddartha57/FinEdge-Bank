namespace FinEdgeBank.Services.Interfaces
{
    public interface INotificationService
    {
        // ── Customer Notifications ──
        Task NotifyAccountApprovedAsync(string email, string name, string accountNumber);
        Task NotifyMoneyDebitedAsync(string email, string name, decimal amount, string accountNumber, string type);
        Task NotifyMoneyCreditedAsync(string email, string name, decimal amount, string accountNumber, string type);
        Task NotifyLoanApprovedAsync(string email, string name, decimal amount, string loanType);
        Task NotifyLoanRejectedAsync(string email, string name, string loanType, string? reason);
        Task NotifyLoanDisbursedAsync(string email, string name, decimal amount, string accountNumber, decimal emi, int tenure);
        Task NotifyEmiPaidAsync(string email, string name, int emiNumber, decimal amount, string loanType, int loanId);
        Task SendBankStatementAsync(string email, string name, string accountNumber, string period, byte[] pdfBytes);

        // ── Employee Notifications ──
        Task NotifyNewAccountRequestAsync(string customerName, string accountType);
        Task NotifyNewLoanApplicationAsync(string customerName, decimal amount, string loanType);
        Task NotifyAccountClosureRequestAsync(string customerName, string accountNumber);

        // ═══════════════════ OTP ═══════════════════
        Task NotifyPasswordResetOtpAsync(string email, string name, string otp);
    }
}
