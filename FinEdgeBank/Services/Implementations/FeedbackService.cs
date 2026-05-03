using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Feedback;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class FeedbackService : IFeedbackService
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;

        public FeedbackService(AppDbContext context, IMapper mapper)
        {
            _context = context;
            _mapper = mapper;
        }

        public async Task<FeedbackResponseDto> SubmitFeedbackAsync(FeedbackCreateDto dto)
        {
            // Verify if the user exists based on Email or Phone Number
            var user = await _context.Users
                .FirstOrDefaultAsync(u => u.Email == dto.EmailOrPhoneNumber || u.PhoneNumber == dto.EmailOrPhoneNumber);

            if (user == null)
            {
                throw new KeyNotFoundException("Account not found. Please create an account to share your experience.");
            }

            var feedback = new Feedback
            {
                UserId = user.UserId,
                Rating = dto.Rating,
                Comments = dto.Comments,
                CreatedAt = DateTime.UtcNow
            };

            _context.Feedbacks.Add(feedback);
            await _context.SaveChangesAsync();

            // Reload with user reference for mapping the CustomerName
            await _context.Entry(feedback).Reference(f => f.User).LoadAsync();

            return _mapper.Map<FeedbackResponseDto>(feedback);
        }

        public async Task<IEnumerable<FeedbackResponseDto>> GetRecentFeedbacksAsync(int count = 5)
        {
            var feedbacks = await _context.Feedbacks
                .Include(f => f.User)
                .OrderByDescending(f => f.CreatedAt)
                .Take(count)
                .ToListAsync();

            return _mapper.Map<IEnumerable<FeedbackResponseDto>>(feedbacks);
        }
    }
}
