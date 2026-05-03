using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.DTOs.Loan
{
    public class LoanFilterDto : BaseFilterDto
    {
        public string? LoanType { get; set; }
        public string? Status { get; set; }
        public decimal? MinAmount { get; set; }
        public decimal? MaxAmount { get; set; }
    }
}
