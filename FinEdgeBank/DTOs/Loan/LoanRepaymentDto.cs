namespace FinEdgeBank.DTOs.Loan
{
    public class LoanRepaymentDto
    {
        public int LoanRepaymentId { get; set; }
        public string? RepaymentRefId { get; set; }
        public decimal AmountPaid { get; set; }
        public DateTime PaymentDate { get; set; }
        public int EMI_Number { get; set; }
        public bool IsPaid { get; set; }
    }
}
