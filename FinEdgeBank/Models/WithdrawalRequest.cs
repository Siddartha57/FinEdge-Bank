namespace FinEdgeBank.Models
{
    public class WithdrawalRequest
    {
        public int WithdrawalRequestId { get; set; }
        public string Token { get; set; }
        public decimal Amount { get; set; }
        public string Status { get; set; } // Pending, Completed, Expired, Cancelled
        public DateTime RequestedAt { get; set; }
        public DateTime ExpiresAt { get; set; }
        public DateTime? CompletedAt { get; set; }
        public int AccountId { get; set; }
        public int? ProcessedByUserId { get; set; }
        public Account Account { get; set; }
        public User ProcessedByUser { get; set; }
    }
}
