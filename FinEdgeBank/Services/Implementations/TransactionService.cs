using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.Helpers;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class TransactionService : ITransactionService
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;
        private readonly ILogger<TransactionService> _logger;
        private readonly INotificationService _notificationService;

        public TransactionService(AppDbContext context, IMapper mapper, ILogger<TransactionService> logger, INotificationService notificationService)
        {
            _context = context;
            _mapper = mapper;
            _logger = logger;
            _notificationService = notificationService;
        }

        // ───────────────────── PASSWORD VERIFICATION ─────────────────────

        private async Task VerifyPasswordAsync(int userId, string password)
        {
            var user = await _context.Users.FindAsync(userId);
            if (user == null)
                throw new KeyNotFoundException("User not found.");

            if (!BCrypt.Net.BCrypt.Verify(password, user.PasswordHash))
                throw new UnauthorizedAccessException("Incorrect password. Transaction denied.");
        }

        // ───────────────────── WITHDRAWAL (Token-based) ─────────────────────

        public async Task<WithdrawalReceiptDto> InitiateWithdrawalAsync(int userId, WithdrawalRequestDto dto)
        {
            // Verify password before processing
            await VerifyPasswordAsync(userId, dto.Password);

            var account = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == dto.AccountId && a.UserId == userId);

            if (account == null)
                throw new KeyNotFoundException("Account not found.");

            if (!account.IsActive)
                throw new InvalidOperationException("Account is not active or not yet approved.");

            if (account.AvailableBalance < dto.Amount)
                throw new InvalidOperationException($"Insufficient available balance. Available: ₹{account.AvailableBalance}");

            // Block the amount
            account.AvailableBalance -= dto.Amount;
            account.BlockedBalance += dto.Amount;

            // Generate unique token
            var token = await GenerateUniqueTokenAsync();

            var withdrawalRequest = new WithdrawalRequest
            {
                Token = token,
                Amount = dto.Amount,
                Status = "Pending",
                RequestedAt = DateTimeHelper.Now,
                ExpiresAt = DateTimeHelper.Now.AddHours(24),
                AccountId = dto.AccountId
            };

            _context.WithdrawalRequests.Add(withdrawalRequest);
            await _context.SaveChangesAsync();

            // Load account number for response
            var receipt = _mapper.Map<WithdrawalReceiptDto>(withdrawalRequest);
            receipt.AccountNumber = account.AccountNumber;

            _logger.LogInformation("Withdrawal request initiated: Token {Token}, Amount ₹{Amount}, AccountId {AccountId}", token, dto.Amount, dto.AccountId);

            return receipt;
        }

        public async Task<List<WithdrawalReceiptDto>> GetMyWithdrawalRequestsAsync(int userId, FinEdgeBank.DTOs.Common.BaseFilterDto filter)
        {
            var accountIds = await _context.Accounts
                .Where(a => a.UserId == userId)
                .Select(a => a.AccountId)
                .ToListAsync();

            var query = _context.WithdrawalRequests
                .Include(wr => wr.Account)
                .Where(wr => accountIds.Contains(wr.AccountId))
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(wr => wr.Token.Contains(filter.SearchTerm) || wr.Account.AccountNumber.Contains(filter.SearchTerm));

            query = filter.SortBy?.ToLower() switch
            {
                "amount" => filter.SortDescending ? query.OrderByDescending(wr => wr.Amount) : query.OrderBy(wr => wr.Amount),
                "expiry" => filter.SortDescending ? query.OrderByDescending(wr => wr.ExpiresAt) : query.OrderBy(wr => wr.ExpiresAt),
                _ => filter.SortDescending ? query.OrderByDescending(wr => wr.RequestedAt) : query.OrderBy(wr => wr.RequestedAt)
            };

            var requests = await query.ToListAsync();

            // Auto-expire any pending requests that have passed their expiry time
            foreach (var req in requests.Where(r => r.Status == "Pending" && r.ExpiresAt <= DateTimeHelper.Now))
            {
                req.Status = "Expired";
                var acc = await _context.Accounts.FindAsync(req.AccountId);
                if (acc != null)
                {
                    acc.AvailableBalance += req.Amount;
                    acc.BlockedBalance -= req.Amount;
                }
            }
            await _context.SaveChangesAsync();

            return requests.Select(r =>
            {
                var dto = _mapper.Map<WithdrawalReceiptDto>(r);
                dto.AccountNumber = r.Account.AccountNumber;
                return dto;
            }).ToList();
        }

        public async Task<WithdrawalReceiptDto> VerifyWithdrawalTokenAsync(string token)
        {
            var request = await _context.WithdrawalRequests
                .Include(wr => wr.Account)
                .FirstOrDefaultAsync(wr => wr.Token == token);

            if (request == null)
                throw new KeyNotFoundException("Withdrawal token not found.");

            // Auto-expire if past expiry time
            if (request.Status == "Pending" && request.ExpiresAt <= DateTimeHelper.Now)
            {
                request.Status = "Expired";
                var acc = await _context.Accounts.FindAsync(request.AccountId);
                if (acc != null)
                {
                    acc.AvailableBalance += request.Amount;
                    acc.BlockedBalance -= request.Amount;
                }
                await _context.SaveChangesAsync();
            }

            if (request.Status != "Pending")
                throw new InvalidOperationException($"Token is not valid. Current status: {request.Status}");

            var receipt = _mapper.Map<WithdrawalReceiptDto>(request);
            receipt.AccountNumber = request.Account.AccountNumber;
            return receipt;
        }

        public async Task<TransactionResponseDto> DisburseWithdrawalAsync(int employeeUserId, string token)
        {
            var request = await _context.WithdrawalRequests
                .Include(wr => wr.Account)
                .FirstOrDefaultAsync(wr => wr.Token == token);

            if (request == null)
                throw new KeyNotFoundException("Withdrawal token not found.");

            if (request.Status == "Pending" && request.ExpiresAt <= DateTimeHelper.Now)
            {
                request.Status = "Expired";
                var acc = request.Account;
                acc.AvailableBalance += request.Amount;
                acc.BlockedBalance -= request.Amount;
                await _context.SaveChangesAsync();
                throw new InvalidOperationException("Token has expired. Reserved amount has been released.");
            }

            if (request.Status != "Pending")
                throw new InvalidOperationException($"Token cannot be disbursed. Current status: {request.Status}");

            using var dbTransaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // Deduct from balance permanently
                var account = request.Account;
                account.Balance -= request.Amount;
                account.BlockedBalance -= request.Amount;

                // Mark request as completed
                request.Status = "Completed";
                request.CompletedAt = DateTimeHelper.Now;
                request.ProcessedByUserId = employeeUserId;

                // Create transaction record
                var transaction = new Transaction
                {
                    Amount = request.Amount,
                    TransactionType = "Withdrawal",
                    TransactionDate = DateTimeHelper.Now,
                    Status = "Completed",
                    Remarks = $"Cash withdrawal via token {token}",
                    FromAccountId = request.AccountId,
                    ReferenceToken = token
                };

                _context.Transactions.Add(transaction);
                await _context.SaveChangesAsync();

                // Generate realistic transaction reference ID
                transaction.TransactionRefId = ReferenceIdGenerator.Generate("TXN", transaction.TransactionId);
                await _context.SaveChangesAsync();
                
                await dbTransaction.CommitAsync();

                _logger.LogInformation("Withdrawal disbursed: Token {Token}, Amount ₹{Amount}, AccountId {AccountId}, by Employee {EmpId}", token, request.Amount, request.AccountId, employeeUserId);

                // Notify customer
                var withdrawUser = await _context.Users.FirstOrDefaultAsync(u => u.UserId == account.UserId);
                if (withdrawUser != null)
                    await _notificationService.NotifyMoneyDebitedAsync(
                        withdrawUser.Email, $"{withdrawUser.FirstName} {withdrawUser.LastName}", request.Amount, account.AccountNumber, "Cash Withdrawal");

                return await MapTransactionResponseAsync(transaction);
            }
            catch
            {
                await dbTransaction.RollbackAsync();
                throw;
            }
        }

        // ───────────────────── DEPOSIT (Employee-only) ─────────────────────

        public async Task<TransactionResponseDto> ProcessDepositAsync(int employeeUserId, DepositRequestDto dto)
        {
            var account = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountNumber == dto.AccountNumber);

            if (account == null)
                throw new KeyNotFoundException("Account not found with the given account number.");

            if (!account.IsActive)
                throw new InvalidOperationException("Account is not active.");

            using var dbTransaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // Credit the account
                account.Balance += dto.Amount;
                account.AvailableBalance += dto.Amount;

                // Create transaction record
                var transaction = new Transaction
                {
                    Amount = dto.Amount,
                    TransactionType = "Deposit",
                    TransactionDate = DateTimeHelper.Now,
                    Status = "Completed",
                    Remarks = dto.Remarks ?? "Cash deposit at branch",
                    FromAccountId = account.AccountId
                };

                _context.Transactions.Add(transaction);
                await _context.SaveChangesAsync();

                // Generate realistic transaction reference ID
                transaction.TransactionRefId = ReferenceIdGenerator.Generate("TXN", transaction.TransactionId);
                await _context.SaveChangesAsync();

                await dbTransaction.CommitAsync();

                _logger.LogInformation("Deposit processed: ₹{Amount} to Account {AccountNumber} by Employee {EmpId}", dto.Amount, dto.AccountNumber, employeeUserId);

                // Notify customer
                var depositUser = await _context.Users.FirstOrDefaultAsync(u => u.UserId == account.UserId);
                if (depositUser != null)
                    await _notificationService.NotifyMoneyCreditedAsync(
                        depositUser.Email, $"{depositUser.FirstName} {depositUser.LastName}", dto.Amount, dto.AccountNumber, "Cash Deposit");

                return await MapTransactionResponseAsync(transaction);
            }
            catch
            {
                await dbTransaction.RollbackAsync();
                throw;
            }
        }

        // ───────────────────── SELF-TRANSFER ─────────────────────

        public async Task<TransactionResponseDto> SelfTransferAsync(int userId, TransferDto dto)
        {
            // Verify password before processing
            await VerifyPasswordAsync(userId, dto.Password);

            if (dto.ToAccountId == null)
                throw new ArgumentException("Destination account is required for self-transfer.");

            if (dto.Amount <= 0)
                throw new InvalidOperationException("Amount must be greater than zero.");

            if (dto.FromAccountId == dto.ToAccountId)
                throw new InvalidOperationException("Source and destination accounts cannot be the same.");

            var fromAccount = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == dto.FromAccountId && a.UserId == userId);

            if (fromAccount == null)
                throw new KeyNotFoundException("Source account not found.");

            if (!fromAccount.IsActive)
                throw new InvalidOperationException("Source account is not active.");

            var toAccount = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == dto.ToAccountId && a.UserId == userId);

            if (toAccount == null)
                throw new KeyNotFoundException("Destination account not found or does not belong to you.");

            if (!toAccount.IsActive)
                throw new InvalidOperationException("Destination account is not active.");

            if (fromAccount.AvailableBalance < dto.Amount)
                throw new InvalidOperationException($"Insufficient available balance. Available: ₹{fromAccount.AvailableBalance}");

            using var dbTransaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // Debit source
                fromAccount.Balance -= dto.Amount;
                fromAccount.AvailableBalance -= dto.Amount;

                // Credit destination
                toAccount.Balance += dto.Amount;
                toAccount.AvailableBalance += dto.Amount;

                // Create transaction
                var transaction = new Transaction
                {
                    Amount = dto.Amount,
                    TransactionType = "SelfTransfer",
                    TransactionDate = DateTimeHelper.Now,
                    Status = "Completed",
                    Remarks = dto.Remarks ?? "Self-transfer between own accounts",
                    FromAccountId = dto.FromAccountId,
                    ToAccountId = dto.ToAccountId
                };

                _context.Transactions.Add(transaction);
                await _context.SaveChangesAsync();

                // Generate realistic transaction reference ID
                transaction.TransactionRefId = ReferenceIdGenerator.Generate("TXN", transaction.TransactionId);
                await _context.SaveChangesAsync();
                
                await dbTransaction.CommitAsync();

                _logger.LogInformation("Self-transfer completed: ₹{Amount} from AccountId {FromId} to AccountId {ToId}", dto.Amount, dto.FromAccountId, dto.ToAccountId);

                // Notify customer (debit + credit)
                var selfUser = await _context.Users.FirstOrDefaultAsync(u => u.UserId == userId);
                if (selfUser != null)
                {
                    await _notificationService.NotifyMoneyDebitedAsync(
                        selfUser.Email, $"{selfUser.FirstName} {selfUser.LastName}", dto.Amount, fromAccount.AccountNumber, "Self Transfer");
                    await _notificationService.NotifyMoneyCreditedAsync(
                        selfUser.Email, $"{selfUser.FirstName} {selfUser.LastName}", dto.Amount, toAccount.AccountNumber, "Self Transfer");
                }

                return await MapTransactionResponseAsync(transaction);
            }
            catch
            {
                await dbTransaction.RollbackAsync();
                throw;
            }
        }

        // ───────────────────── BENEFICIARY TRANSFER ─────────────────────

        public async Task<TransactionResponseDto> BeneficiaryTransferAsync(int userId, TransferDto dto)
        {
            // Verify password before processing
            await VerifyPasswordAsync(userId, dto.Password);

            if (dto.BeneficiaryId == null)
                throw new ArgumentException("Beneficiary is required for beneficiary transfer.");

            if (dto.Amount <= 0)
                throw new InvalidOperationException("Amount must be greater than zero.");

            var fromAccount = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == dto.FromAccountId && a.UserId == userId);

            if (fromAccount == null)
                throw new KeyNotFoundException("Source account not found.");

            if (!fromAccount.IsActive)
                throw new InvalidOperationException("Source account is not active.");

            var beneficiary = await _context.Beneficiaries
                .FirstOrDefaultAsync(b => b.BeneficiaryId == dto.BeneficiaryId && b.UserId == userId);

            if (beneficiary == null)
                throw new KeyNotFoundException("Beneficiary not found or does not belong to you.");

            if (fromAccount.AvailableBalance < dto.Amount)
                throw new InvalidOperationException($"Insufficient available balance. Available: ₹{fromAccount.AvailableBalance}");

            using var dbTransaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // Debit source account
                fromAccount.Balance -= dto.Amount;
                fromAccount.AvailableBalance -= dto.Amount;

                // If beneficiary's account exists within this bank, credit it
                var beneficiaryAccount = await _context.Accounts
                    .FirstOrDefaultAsync(a => a.AccountNumber == beneficiary.AccountNumber);

                int? toAccountId = null;
                if (beneficiaryAccount != null && beneficiaryAccount.IsActive)
                {
                    beneficiaryAccount.Balance += dto.Amount;
                    beneficiaryAccount.AvailableBalance += dto.Amount;
                    toAccountId = beneficiaryAccount.AccountId;
                }

                // Create transaction
                var transaction = new Transaction
                {
                    Amount = dto.Amount,
                    TransactionType = "BeneficiaryTransfer",
                    TransactionDate = DateTimeHelper.Now,
                    Status = "Completed",
                    Remarks = dto.Remarks ?? $"Transfer to {beneficiary.BeneficiaryName}",
                    FromAccountId = dto.FromAccountId,
                    ToAccountId = toAccountId,
                    BeneficiaryId = dto.BeneficiaryId
                };

                _context.Transactions.Add(transaction);
                await _context.SaveChangesAsync();

                // Generate realistic transaction reference ID
                transaction.TransactionRefId = ReferenceIdGenerator.Generate("TXN", transaction.TransactionId);
                await _context.SaveChangesAsync();
                
                await dbTransaction.CommitAsync();

                // Notify sender (debit)
                var benUser = await _context.Users.FirstOrDefaultAsync(u => u.UserId == userId);
                if (benUser != null)
                    await _notificationService.NotifyMoneyDebitedAsync(
                        benUser.Email, $"{benUser.FirstName} {benUser.LastName}", dto.Amount, fromAccount.AccountNumber, "Beneficiary Transfer");

                return await MapTransactionResponseAsync(transaction);
            }
            catch
            {
                await dbTransaction.RollbackAsync();
                throw;
            }
        }

        // ───────────────────── ACCOUNT-NUMBER TRANSFER (with auto-beneficiary) ─────────────────────

        public async Task<TransactionResponseDto> AccountTransferAsync(int userId, AccountTransferDto dto)
        {
            // Verify password before processing
            await VerifyPasswordAsync(userId, dto.Password);

            var fromAccount = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == dto.FromAccountId && a.UserId == userId);

            if (fromAccount == null)
                throw new KeyNotFoundException("Source account not found.");

            if (dto.Amount <= 0)
                throw new InvalidOperationException("Amount must be greater than zero.");

            if (!fromAccount.IsActive)
                throw new InvalidOperationException("Source account is not active.");

            if (fromAccount.AccountNumber == dto.ReceiverAccountNumber)
                throw new InvalidOperationException("Cannot transfer to the same account.");

            if (fromAccount.AvailableBalance < dto.Amount)
                throw new InvalidOperationException($"Insufficient available balance. Available: ₹{fromAccount.AvailableBalance}");

            using var dbTransaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // Check if receiver is already a beneficiary
                var existingBeneficiary = await _context.Beneficiaries
                    .FirstOrDefaultAsync(b => b.UserId == userId && b.AccountNumber == dto.ReceiverAccountNumber);

                // Auto-add to beneficiary if not exists
                if (existingBeneficiary == null)
                {
                    existingBeneficiary = new Beneficiary
                    {
                        BeneficiaryName = dto.ReceiverName,
                        AccountNumber = dto.ReceiverAccountNumber,
                        BankName = dto.BankName,
                        BranchName = dto.BranchName,
                        IFSCCode = dto.IFSCCode,
                        UserId = userId,
                        AddedAt = DateTimeHelper.Now
                    };
                    _context.Beneficiaries.Add(existingBeneficiary);
                    await _context.SaveChangesAsync();

                    // Generate realistic beneficiary reference ID
                    existingBeneficiary.BeneficiaryRefId = ReferenceIdGenerator.Generate("BEN", existingBeneficiary.BeneficiaryId);
                    await _context.SaveChangesAsync();
                }

                // Debit source account
                fromAccount.Balance -= dto.Amount;
                fromAccount.AvailableBalance -= dto.Amount;

                // If receiver account exists within this bank, credit it
                var receiverAccount = await _context.Accounts
                    .FirstOrDefaultAsync(a => a.AccountNumber == dto.ReceiverAccountNumber);

                int? toAccountId = null;
                if (receiverAccount != null && receiverAccount.IsActive)
                {
                    receiverAccount.Balance += dto.Amount;
                    receiverAccount.AvailableBalance += dto.Amount;
                    toAccountId = receiverAccount.AccountId;
                }

                // Create transaction
                var transaction = new Transaction
                {
                    Amount = dto.Amount,
                    TransactionType = "BankTransfer",
                    TransactionDate = DateTimeHelper.Now,
                    Status = "Completed",
                    Remarks = dto.Remarks ?? $"Transfer to {dto.ReceiverName} ({dto.ReceiverAccountNumber})",
                    FromAccountId = dto.FromAccountId,
                    ToAccountId = toAccountId,
                    BeneficiaryId = existingBeneficiary.BeneficiaryId
                };

                _context.Transactions.Add(transaction);
                await _context.SaveChangesAsync();

                // Generate realistic transaction reference ID
                transaction.TransactionRefId = ReferenceIdGenerator.Generate("TXN", transaction.TransactionId);
                await _context.SaveChangesAsync();

                await dbTransaction.CommitAsync();

                // Notify sender (debit)
                var accTransUser = await _context.Users.FirstOrDefaultAsync(u => u.UserId == userId);
                if (accTransUser != null)
                    await _notificationService.NotifyMoneyDebitedAsync(
                        accTransUser.Email, $"{accTransUser.FirstName} {accTransUser.LastName}", dto.Amount, fromAccount.AccountNumber, "Bank Transfer");

                return await MapTransactionResponseAsync(transaction);
            }
            catch
            {
                await dbTransaction.RollbackAsync();
                throw;
            }
        }

        // ───────────────────── TRANSACTION HISTORY ─────────────────────

        public async Task<List<TransactionResponseDto>> GetTransactionHistoryAsync(int userId, TransactionFilterDto filter)
        {
            var accountIds = await _context.Accounts
                .Where(a => a.UserId == userId)
                .Select(a => a.AccountId)
                .ToListAsync();

            var query = _context.Transactions
                .Include(t => t.FromAccount)
                .Include(t => t.ToAccount)
                .Include(t => t.Beneficiary)
                .Where(t => accountIds.Contains(t.FromAccountId) ||
                            (t.ToAccountId.HasValue && accountIds.Contains(t.ToAccountId.Value)))
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(t => t.ReferenceToken != null && t.ReferenceToken.Contains(filter.SearchTerm));

            // Apply filters
            if (filter.AccountId.HasValue)
                query = query.Where(t => t.FromAccountId == filter.AccountId || t.ToAccountId == filter.AccountId);

            if (filter.FromDate.HasValue)
                query = query.Where(t => t.TransactionDate >= filter.FromDate.Value);

            if (filter.ToDate.HasValue)
                query = query.Where(t => t.TransactionDate <= filter.ToDate.Value);

            if (!string.IsNullOrEmpty(filter.TransactionType))
                query = query.Where(t => t.TransactionType == filter.TransactionType);

            query = filter.SortBy?.ToLower() switch
            {
                "amount" => filter.SortDescending ? query.OrderByDescending(t => t.Amount) : query.OrderBy(t => t.Amount),
                "date" => filter.SortDescending ? query.OrderByDescending(t => t.TransactionDate) : query.OrderBy(t => t.TransactionDate),
                _ => filter.SortDescending ? query.OrderByDescending(t => t.TransactionDate) : query.OrderBy(t => t.TransactionDate)
            };

            var transactions = await query.ToListAsync();

            return _mapper.Map<List<TransactionResponseDto>>(transactions);
        }

        // ───────────────────── HELPERS ─────────────────────

        private async Task<string> GenerateUniqueTokenAsync()
        {
            var random = new Random();
            string token;
            do
            {
                token = "WD" + random.Next(10000, 99999).ToString();
            }
            while (await _context.WithdrawalRequests.AnyAsync(wr => wr.Token == token));

            return token;
        }

        private async Task<TransactionResponseDto> MapTransactionResponseAsync(Transaction transaction)
        {
            var fullTransaction = await _context.Transactions
                .AsNoTracking()
                .Include(t => t.FromAccount)
                .Include(t => t.ToAccount)
                .Include(t => t.Beneficiary)
                .FirstOrDefaultAsync(t => t.TransactionId == transaction.TransactionId);

            return _mapper.Map<TransactionResponseDto>(fullTransaction ?? transaction);
        }
    }
}
