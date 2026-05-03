namespace FinEdgeBank.Models
{
    public class Transaction
    {
        public int TransactionId { get; set; }
        public string? TransactionRefId { get; set; }
        public decimal Amount { get; set; }
        public string TransactionType { get; set; }
        public DateTime TransactionDate { get; set; }
        public string Status { get; set; }
        public string? Remarks { get; set; }
        public int FromAccountId { get; set; }
        public int? ToAccountId { get; set; }
        public string? ReferenceToken { get; set; }
        public int? BeneficiaryId { get; set; }
        public Account FromAccount { get; set; }
        public Account ToAccount { get; set; }
        public Beneficiary Beneficiary { get; set; }
    }
}
