using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.DTOs.Account
{
    public class AccountFilterDto : BaseFilterDto
    {
        public string? AccountType { get; set; }
        public bool? IsActive { get; set; }
        public decimal? MinBalance { get; set; }
        public decimal? MaxBalance { get; set; }
    }
}
