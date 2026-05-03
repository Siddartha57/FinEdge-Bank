namespace FinEdgeBank.Models
{
    public class LoanRepayment
    {
        public int LoanRepaymentId { get; set; }
        public string? RepaymentRefId { get; set; }
        public decimal AmountPaid { get; set; }
        public DateTime PaymentDate { get; set; }
        public int EMI_Number { get; set; }
        public bool IsPaid { get; set; }
        public int LoanId { get; set; }
        public Loan Loan { get; set; }
    }
}
