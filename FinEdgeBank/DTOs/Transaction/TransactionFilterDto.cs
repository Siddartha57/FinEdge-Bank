using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.DTOs.Transaction
{
    public class TransactionFilterDto : BaseFilterDto
    {
        public int? AccountId { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
        public string? TransactionType { get; set; }
    }
}
