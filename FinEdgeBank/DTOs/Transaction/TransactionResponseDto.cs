namespace FinEdgeBank.DTOs.Transaction
{
    public class TransactionResponseDto
    {
        public int TransactionId { get; set; }
        public string? TransactionRefId { get; set; }
        public decimal Amount { get; set; }
        public string? TransactionType { get; set; }
        public DateTime TransactionDate { get; set; }
        public string? Status { get; set; }
        public string? Remarks { get; set; }
        public string? FromAccountNumber { get; set; }
        public string? ToAccountNumber { get; set; }
        public string? BeneficiaryName { get; set; }
        public string? ReferenceToken { get; set; }
    }
}
