using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IReferenceResolverService
    {
        Task<ReferenceResolutionDto> ResolveReferenceIdAsync(string referenceId);
    }
}
