using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.DTOs.User
{
    public class UserFilterDto : BaseFilterDto
    {
        public bool? IsActive { get; set; }
        public int? RoleId { get; set; }
    }
}
