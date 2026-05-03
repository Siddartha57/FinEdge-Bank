using FinEdgeBank.DTOs.Feedback;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IFeedbackService
    {
        Task<FeedbackResponseDto> SubmitFeedbackAsync(FeedbackCreateDto dto);
        Task<IEnumerable<FeedbackResponseDto>> GetRecentFeedbacksAsync(int count = 5);
    }
}
