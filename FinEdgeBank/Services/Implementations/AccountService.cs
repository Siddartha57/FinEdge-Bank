using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Account;
using FinEdgeBank.Helpers;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using FinEdgeBank.DTOs.Common;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class AccountService : IAccountService
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;
        private readonly ILogger<AccountService> _logger;
        private readonly INotificationService _notificationService;

        public AccountService(AppDbContext context, IMapper mapper, ILogger<AccountService> logger, INotificationService notificationService)
        {
            _context = context;
            _mapper = mapper;
            _logger = logger;
            _notificationService = notificationService;
        }

        public async Task<AccountResponseDto> OpenAccountAsync(int userId, OpenAccountDto request)
        {
            var branch = await _context.Branches
                .Include(b => b.Bank)
                .FirstOrDefaultAsync(b => b.BranchId == request.BranchId);

            if (branch == null)
                throw new KeyNotFoundException("Branch not found.");

            // Only allow account opening at FinEdge Bank branches
            if (branch.Bank.BankName != "FinEdge Bank")
                throw new InvalidOperationException($"Accounts can only be opened at FinEdge Bank branches. '{branch.BranchName}' belongs to '{branch.Bank.BankName}'.");

            // ── Handle Funding Account (existing customer scenario) ──
            Account? fundingAccount = null;
            if (request.FundingAccountId.HasValue)
            {
                fundingAccount = await _context.Accounts
                    .FirstOrDefaultAsync(a => a.AccountId == request.FundingAccountId.Value && a.UserId == userId);

                if (fundingAccount == null)
                    throw new KeyNotFoundException("Funding account not found or does not belong to you.");

                if (!fundingAccount.IsActive)
                    throw new InvalidOperationException("Funding account is not active.");

                if (fundingAccount.AvailableBalance < request.InitialDeposit)
                    throw new InvalidOperationException($"Insufficient available balance in funding account. Available: ₹{fundingAccount.AvailableBalance}");

                // Block the amount in the funding account
                fundingAccount.AvailableBalance -= request.InitialDeposit;
                fundingAccount.BlockedBalance += request.InitialDeposit;
            }

            var accountNumber = GenerateAccountNumber();

            // New account starts with Balance = 0; deposit is credited only upon approval
            var account = new Account
            {
                AccountNumber = accountNumber,
                AccountType = request.AccountType!,
                Balance = 0,
                AvailableBalance = 0,
                BlockedBalance = 0,
                InitialDeposit = request.InitialDeposit,
                FundingAccountId = request.FundingAccountId,
                IsActive = false,
                IsCloseRequested = false,
                NomineeDetails = request.NomineeDetails,
                UserId = userId,
                BranchId = request.BranchId,
                CreatedAt = DateTimeHelper.Now
            };

            _context.Accounts.Add(account);
            await _context.SaveChangesAsync();

            var createdAccount = await _context.Accounts
                .Include(a => a.Branch)
                .FirstAsync(a => a.AccountId == account.AccountId);

            var depositInfo = fundingAccount != null
                ? $"₹{request.InitialDeposit} blocked from account {fundingAccount.AccountNumber}"
                : $"₹{request.InitialDeposit} pending cash deposit";

            _logger.LogInformation("Account {AccountNumber} opened for UserId {UserId} at Branch {BranchId}. {DepositInfo}",
                accountNumber, userId, request.BranchId, depositInfo);

            // Notify employees about new account request
            var user = await _context.Users.FindAsync(userId);
            if (user != null)
                await _notificationService.NotifyNewAccountRequestAsync(
                    $"{user.FirstName} {user.LastName}", request.AccountType!);

            return _mapper.Map<AccountResponseDto>(createdAccount);
        }

        public async Task<PaginatedResponseDto<AccountResponseDto>> GetMyAccountsAsync(int userId, int page = 1, int pageSize = 10)
        {
            var accounts = await _context.Accounts
                .Include(a => a.Branch)
                .Where(a => a.UserId == userId)
                .OrderByDescending(a => a.CreatedAt)
                .ToListAsync();

            var mappedAccounts = _mapper.Map<List<AccountResponseDto>>(accounts);
            return PaginationHelper.Paginate(mappedAccounts, page, pageSize);
        }

        public async Task<AccountSummaryDto> GetAccountBalanceAsync(int userId, int accountId)
        {
            var account = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == accountId && a.UserId == userId);

            if (account == null)
                throw new KeyNotFoundException("Account not found.");

            return _mapper.Map<AccountSummaryDto>(account);
        }

        public async Task<string> RequestAccountClosureAsync(int userId, int accountId, string password)
        {
            await VerifyPasswordAsync(userId, password);

            var account = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == accountId && a.UserId == userId);

            if (account == null)
                throw new KeyNotFoundException("Account not found.");

            if (!account.IsActive)
                throw new InvalidOperationException("Account is already closed.");

            if (account.IsCloseRequested)
                throw new InvalidOperationException("Closure request already submitted.");

            if (account.Balance > 0)
                throw new InvalidOperationException($"Please withdraw or transfer the remaining balance of ₹{account.Balance} before requesting closure.");

            account.IsCloseRequested = true;
            account.CloseRequestedDate = DateTimeHelper.Now;
            await _context.SaveChangesAsync();

            _logger.LogInformation("Account closure requested for AccountId {AccountId} by UserId {UserId}", accountId, userId);

            // Notify employees about closure request
            var closureUser = await _context.Users.FindAsync(userId);
            if (closureUser != null)
                await _notificationService.NotifyAccountClosureRequestAsync(
                    $"{closureUser.FirstName} {closureUser.LastName}", account.AccountNumber);

            return "Account closure request submitted successfully. A bank employee will process your request.";
        }

        private async Task VerifyPasswordAsync(int userId, string password)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null || !BCrypt.Net.BCrypt.Verify(password, user.PasswordHash))
                throw new UnauthorizedAccessException("Invalid password.");
        }

        private string GenerateAccountNumber()
        {
            var random = new Random();
            return "FEB" + DateTimeHelper.Now.ToString("yyyyMMdd") + random.Next(100000, 999999).ToString();
        }
    }
}
