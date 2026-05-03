namespace FinEdgeBank.DTOs.Loan
{
    public class LoanTypeDto
    {
        public int LoanTypeId { get; set; }
        public string? LoanTypeCode { get; set; }
        public string? LoanName { get; set; }
        public decimal InterestRate { get; set; }
        public int MaxTenureMonths { get; set; }
        public decimal? MinLoanAmount { get; set; }
        public decimal? MaxLoanAmount { get; set; }
        public string? Description { get; set; }
    }
}
