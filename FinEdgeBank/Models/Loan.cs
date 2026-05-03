namespace FinEdgeBank.Models
{
    public class Loan
    {
        public int LoanId { get; set; }
        public string? LoanRefId { get; set; }
        public decimal LoanAmount { get; set; }
        public int TenureMonths { get; set; }
        public decimal InterestRate { get; set; }
        public DateTime AppliedDate { get; set; }
        public string Status { get; set; }
        public DateTime? ApprovedDate { get; set; }
        public DateTime? DisbursedDate { get; set; }
        public string? RejectionReason { get; set; }
        public int UserId { get; set; }
        public int AccountId { get; set; }
        public int LoanTypeId { get; set; }
        public User User { get; set; }
        public Account Account { get; set; }
        public LoanType LoanType { get; set; }
        public ICollection<LoanRepayment> LoanRepayments { get; set; }
    }
}
