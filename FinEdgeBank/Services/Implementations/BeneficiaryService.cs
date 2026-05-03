using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Beneficiary;
using FinEdgeBank.Helpers;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using FinEdgeBank.DTOs.Common;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class BeneficiaryService : IBeneficiaryService
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;
        private readonly ILogger<BeneficiaryService> _logger;

        public BeneficiaryService(AppDbContext context, IMapper mapper, ILogger<BeneficiaryService> logger)
        {
            _context = context;
            _mapper = mapper;
            _logger = logger;
        }

        public async Task<BeneficiaryResponseDto> AddBeneficiaryAsync(int userId, AddBeneficiaryDto dto)
        {
            await VerifyPasswordAsync(userId, dto.Password!);

            // Check if beneficiary with same account number already exists for this user
            var exists = await _context.Beneficiaries
                .AnyAsync(b => b.UserId == userId && b.AccountNumber == dto.AccountNumber);

            if (exists)
                throw new InvalidOperationException("A beneficiary with this account number already exists.");

            var beneficiary = _mapper.Map<Beneficiary>(dto);
            beneficiary.UserId = userId;
            beneficiary.AddedAt = DateTimeHelper.Now;

            _context.Beneficiaries.Add(beneficiary);
            await _context.SaveChangesAsync();

            // Generate realistic beneficiary reference ID
            beneficiary.BeneficiaryRefId = ReferenceIdGenerator.Generate("BEN", beneficiary.BeneficiaryId);
            await _context.SaveChangesAsync();

            return _mapper.Map<BeneficiaryResponseDto>(beneficiary);
        }

        private async Task VerifyPasswordAsync(int userId, string password)
        {
            if (string.IsNullOrWhiteSpace(password))
                throw new UnauthorizedAccessException("Password cannot be empty.");

            var user = await _context.Users.FindAsync(userId);
            if (user == null || !BCrypt.Net.BCrypt.Verify(password, user.PasswordHash))
                throw new UnauthorizedAccessException("Invalid password.");
        }

        public async Task<PaginatedResponseDto<BeneficiaryResponseDto>> GetBeneficiariesAsync(int userId, int page = 1, int pageSize = 10)
        {
            var beneficiaries = await _context.Beneficiaries
                .Where(b => b.UserId == userId)
                .OrderByDescending(b => b.AddedAt)
                .ToListAsync();

            var mappedBeneficiaries = _mapper.Map<List<BeneficiaryResponseDto>>(beneficiaries);
            return PaginationHelper.Paginate(mappedBeneficiaries, page, pageSize);
        }

        public async Task<string> DeleteBeneficiaryAsync(int userId, int beneficiaryId)
        {
            var beneficiary = await _context.Beneficiaries
                .FirstOrDefaultAsync(b => b.BeneficiaryId == beneficiaryId && b.UserId == userId);

            if (beneficiary == null)
                throw new KeyNotFoundException("Beneficiary not found.");

            _context.Beneficiaries.Remove(beneficiary);
            await _context.SaveChangesAsync();

            return "Beneficiary removed successfully.";
        }
    }
}
