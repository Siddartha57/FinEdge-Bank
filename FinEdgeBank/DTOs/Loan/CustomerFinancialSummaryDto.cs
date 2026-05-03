namespace FinEdgeBank.DTOs.Loan
{
    public class CustomerFinancialSummaryDto
    {
        // Customer Info
        public string? CustomerName { get; set; }
        public string? Email { get; set; }
        public string? PhoneNumber { get; set; }

        // Account Info
        public string? AccountNumber { get; set; }
        public string? AccountType { get; set; }
        public decimal Balance { get; set; }
        public decimal AvailableBalance { get; set; }
        public int AccountAgeDays { get; set; }

        // Transaction Analysis
        public decimal TotalInbound { get; set; }
        public decimal TotalOutbound { get; set; }
        public decimal NetFlow { get; set; }
        public int TotalTransactions { get; set; }
        public int InboundTransactions { get; set; }
        public int OutboundTransactions { get; set; }
        public DateTime? LastTransactionDate { get; set; }

        // Existing Loan Exposure
        public int ExistingActiveLoans { get; set; }
        public decimal ExistingLoanTotalAmount { get; set; }

        // Requested Loan Details
        public string? RequestedLoanType { get; set; }
        public decimal RequestedLoanAmount { get; set; }
        public int RequestedTenureMonths { get; set; }
        public decimal RequestedEMI { get; set; }

        // Advisory Recommendation
        public string? Recommendation { get; set; }
        public string? RecommendationReason { get; set; }
    }
}
