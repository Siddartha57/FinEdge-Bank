namespace FinEdgeBank.DTOs.Loan
{
    public class LoanResponseDto
    {
        public int LoanId { get; set; }
        public string? LoanRefId { get; set; }
        public string? LoanTypeName { get; set; }
        public decimal LoanAmount { get; set; }
        public int TenureMonths { get; set; }
        public decimal InterestRate { get; set; }
        public string? Status { get; set; }
        public DateTime AppliedDate { get; set; }
        public DateTime? ApprovedDate { get; set; }
        public DateTime? DisbursedDate { get; set; }
        public string? RejectionReason { get; set; }
        public string? AccountNumber { get; set; }
        public decimal EMI { get; set; }
    }
}
