namespace FinEdgeBank.DTOs.Transaction
{
    public class WithdrawalReceiptDto
    {
        public int WithdrawalRequestId { get; set; }
        public string? Token { get; set; }
        public string? AccountNumber { get; set; }
        public decimal Amount { get; set; }
        public DateTime RequestedAt { get; set; }
        public DateTime ExpiresAt { get; set; }
        public string? Status { get; set; }
    }
}
