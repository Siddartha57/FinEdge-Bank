namespace FinEdgeBank.Models
{
    public class LoanType
    {
        public int LoanTypeId { get; set; }
        public string? LoanTypeCode { get; set; }
        public string LoanName { get; set; }
        public decimal InterestRate { get; set; }
        public int MaxTenureMonths { get; set; }
        public decimal? MinLoanAmount { get; set; }
        public decimal? MaxLoanAmount { get; set; }
        public string? Description { get; set; }
        public ICollection<Loan> Loans { get; set; }
    }
}
