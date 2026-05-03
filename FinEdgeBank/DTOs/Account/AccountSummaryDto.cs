namespace FinEdgeBank.DTOs.Account
{
    public class AccountSummaryDto
    {
        public int AccountId { get; set; }
        public string? AccountNumber { get; set; }
        public string? AccountType { get; set; }
        public decimal Balance { get; set; }
        public decimal AvailableBalance { get; set; }
        public decimal BlockedBalance { get; set; }
    }
}
