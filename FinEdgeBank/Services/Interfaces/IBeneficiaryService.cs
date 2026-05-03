using FinEdgeBank.DTOs.Beneficiary;
using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IBeneficiaryService
    {
        Task<BeneficiaryResponseDto> AddBeneficiaryAsync(int userId, AddBeneficiaryDto dto);
        Task<PaginatedResponseDto<BeneficiaryResponseDto>> GetBeneficiariesAsync(int userId, int page = 1, int pageSize = 10);
        Task<string> DeleteBeneficiaryAsync(int userId, int beneficiaryId);
    }
}
