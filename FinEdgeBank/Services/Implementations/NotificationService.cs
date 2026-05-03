using FinEdgeBank.Services.Interfaces;
using FinEdgeBank.Settings;
using Microsoft.Extensions.Options;

namespace FinEdgeBank.Services.Implementations
{
    public class NotificationService : INotificationService
    {
        private readonly IEmailService _emailService;
        private readonly EmailSettings _settings;
        private readonly ILogger<NotificationService> _logger;

        public NotificationService(IEmailService emailService, IOptions<EmailSettings> settings, ILogger<NotificationService> logger)
        {
            _emailService = emailService;
            _settings = settings.Value;
            _logger = logger;
        }

        // ═══════════════════ CUSTOMER NOTIFICATIONS ═══════════════════

        public async Task NotifyAccountApprovedAsync(string email, string name, string accountNumber)
        {
            var subject = "Your FinEdge Bank Account Has Been Approved! ✅";
            var body = BuildTemplate(name,
                "Great news! Your bank account has been approved and is now active.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Account Number</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{accountNumber}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Status</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0;color:#28a745;font-weight:600'>Active</td></tr>",
                "You can now start using your account for deposits, withdrawals, and transfers.");
            await _emailService.SendEmailAsync(email, subject, body);
        }

        public async Task NotifyMoneyDebitedAsync(string email, string name, decimal amount, string accountNumber, string type)
        {
            var subject = $"₹{amount:N2} Debited from Your Account";
            var body = BuildTemplate(name,
                $"₹{amount:N2} has been debited from your account.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Transaction Type</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{type}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Amount</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0;color:#dc3545;font-weight:600'>- ₹{amount:N2}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Account</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{accountNumber}</td></tr>",
                "If you did not authorize this transaction, please contact us immediately.");
            await _emailService.SendEmailAsync(email, subject, body);
        }

        public async Task NotifyMoneyCreditedAsync(string email, string name, decimal amount, string accountNumber, string type)
        {
            var subject = $"₹{amount:N2} Credited to Your Account";
            var body = BuildTemplate(name,
                $"₹{amount:N2} has been credited to your account.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Transaction Type</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{type}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Amount</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0;color:#28a745;font-weight:600'>+ ₹{amount:N2}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Account</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{accountNumber}</td></tr>",
                null);
            await _emailService.SendEmailAsync(email, subject, body);
        }

        public async Task NotifyLoanApprovedAsync(string email, string name, decimal amount, string loanType)
        {
            var subject = $"Your {loanType} Application Has Been Approved! ✅";
            var body = BuildTemplate(name,
                $"Your loan application for <strong>{loanType}</strong> has been approved.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Loan Type</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{loanType}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Loan Amount</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>₹{amount:N2}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Status</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0;color:#28a745;font-weight:600'>Approved — Awaiting Disbursement</td></tr>",
                "A bank employee will disburse the loan amount to your linked account shortly.");
            await _emailService.SendEmailAsync(email, subject, body);
        }

        public async Task NotifyLoanRejectedAsync(string email, string name, string loanType, string? reason)
        {
            var subject = $"Your {loanType} Application Update";
            var reasonRow = string.IsNullOrEmpty(reason) ? "" :
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Reason</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{reason}</td></tr>";
            var body = BuildTemplate(name,
                $"We regret to inform you that your <strong>{loanType}</strong> application has been rejected.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Loan Type</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{loanType}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Status</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0;color:#dc3545;font-weight:600'>Rejected</td></tr>
                   {reasonRow}",
                "You may apply again in the future or contact the bank for more details.");
            await _emailService.SendEmailAsync(email, subject, body);
        }

        public async Task NotifyLoanDisbursedAsync(string email, string name, decimal amount, string accountNumber, decimal emi, int tenure)
        {
            var subject = $"Loan of ₹{amount:N2} Disbursed to Your Account";
            var body = BuildTemplate(name,
                "Your loan has been disbursed. The amount has been credited to your account.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Disbursed Amount</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>₹{amount:N2}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Credited To</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{accountNumber}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Monthly EMI</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>₹{emi:N2}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Tenure</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{tenure} months</td></tr>",
                "Please ensure timely EMI payments to avoid penalties.");
            await _emailService.SendEmailAsync(email, subject, body);
        }

        public async Task NotifyEmiPaidAsync(string email, string name, int emiNumber, decimal amount, string loanType, int loanId)
        {
            var subject = $"EMI #{emiNumber} Payment Confirmed — {loanType}";
            var body = BuildTemplate(name,
                $"Your EMI payment for <strong>{loanType}</strong> has been successfully processed.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Loan ID</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>#{loanId}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>EMI Number</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>#{emiNumber}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Amount Paid</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>₹{amount:N2}</td></tr>",
                null);
            await _emailService.SendEmailAsync(email, subject, body);
        }

        public async Task SendBankStatementAsync(string email, string name, string accountNumber, string period, byte[] pdfBytes)
        {
            var subject = $"Your FinEdge Bank Statement - {period}";
            var body = BuildTemplate(name,
                "Please find your requested bank statement attached.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Account Number</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{accountNumber}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Statement Period</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{period}</td></tr>",
                "Password protection is not enabled for this document. Please keep it safe.");
            await _emailService.SendEmailWithAttachmentAsync(email, subject, body, pdfBytes, $"Statement_{accountNumber}.pdf");
        }

        // ═══════════════════ EMPLOYEE NOTIFICATIONS ═══════════════════

        public async Task NotifyNewAccountRequestAsync(string customerName, string accountType)
        {
            var subject = $"New Account Request: {customerName}";
            var body = BuildTemplate("Team",
                "A new account opening request requires your attention.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Customer</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{customerName}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Account Type</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{accountType}</td></tr>",
                "Please review and approve/reject the request in the employee portal.");
            await _emailService.SendEmailAsync(_settings.EmployeeNotificationEmail, subject, body);
        }

        public async Task NotifyNewLoanApplicationAsync(string customerName, decimal amount, string loanType)
        {
            var subject = $"New Loan Application: {customerName} — ₹{amount:N2}";
            var body = BuildTemplate("Team",
                "A new loan application requires your review.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Customer</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{customerName}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Loan Type</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{loanType}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Amount</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>₹{amount:N2}</td></tr>",
                "Please review the application in the employee portal.");
            await _emailService.SendEmailAsync(_settings.EmployeeNotificationEmail, subject, body);
        }

        public async Task NotifyAccountClosureRequestAsync(string customerName, string accountNumber)
        {
            var subject = $"Account Closure Request: {accountNumber}";
            var body = BuildTemplate("Team",
                "A customer has requested account closure.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Customer</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{customerName}</td></tr>
                   <tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>Account Number</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0'>{accountNumber}</td></tr>",
                "Please process the closure request in the employee portal.");
            await _emailService.SendEmailAsync(_settings.EmployeeNotificationEmail, subject, body);
        }

        // ═══════════════════ AUTHENTICATION NOTIFICATIONS ═══════════════════

        public async Task NotifyPasswordResetOtpAsync(string email, string name, string otp)
        {
            var subject = "Your Password Reset OTP Code 🔐";
            var body = BuildTemplate(name,
                "You requested to reset your password. Use the following 6-digit OTP code to proceed.",
                $@"<tr><td style='padding:8px 12px;border:1px solid #e0e0e0;background:#f8f9fa;font-weight:600'>OTP Code</td>
                    <td style='padding:8px 12px;border:1px solid #e0e0e0;font-size:24px;letter-spacing:4px;color:#1a237e;font-weight:bold;text-align:center;'>{otp}</td></tr>",
                "This code is valid for 10 minutes. If you did not request a password reset, please ignore this email.");
            await _emailService.SendEmailAsync(email, subject, body);
        }

        // ═══════════════════ HTML TEMPLATE ═══════════════════

        private static string BuildTemplate(string name, string message, string tableRows, string? footer)
        {
            var footerHtml = string.IsNullOrEmpty(footer) ? "" :
                $"<p style='margin:16px 0 0;color:#666;font-size:14px'>{footer}</p>";

            return $@"
<!DOCTYPE html>
<html>
<body style='margin:0;padding:0;background:#f4f4f7;font-family:Arial,Helvetica,sans-serif'>
<table width='100%' cellpadding='0' cellspacing='0' style='background:#f4f4f7;padding:32px 0'>
<tr><td align='center'>
<table width='600' cellpadding='0' cellspacing='0' style='background:#ffffff;border-radius:8px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08)'>
  <!-- Header -->
  <tr>
    <td style='background:linear-gradient(135deg,#1a237e,#283593);padding:28px 32px;text-align:center'>
      <h1 style='margin:0;color:#ffffff;font-size:22px;letter-spacing:1px'>🏦 FinEdge Bank</h1>
    </td>
  </tr>
  <!-- Body -->
  <tr>
    <td style='padding:32px'>
      <p style='margin:0 0 8px;font-size:16px;color:#333'>Dear <strong>{name}</strong>,</p>
      <p style='margin:0 0 20px;font-size:15px;color:#555;line-height:1.6'>{message}</p>
      <table width='100%' cellpadding='0' cellspacing='0' style='border-collapse:collapse;margin:0 0 20px'>
        {tableRows}
      </table>
      {footerHtml}
    </td>
  </tr>
  <!-- Footer -->
  <tr>
    <td style='background:#f8f9fa;padding:20px 32px;text-align:center;border-top:1px solid #e0e0e0'>
      <p style='margin:0;font-size:12px;color:#999'>This is an automated notification from FinEdge Bank. Please do not reply to this email.</p>
      <p style='margin:4px 0 0;font-size:12px;color:#bbb'>© 2026 FinEdge Bank. All rights reserved.</p>
    </td>
  </tr>
</table>
</td></tr>
</table>
</body>
</html>";
        }
    }
}
