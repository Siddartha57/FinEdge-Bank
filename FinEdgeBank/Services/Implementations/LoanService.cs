using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.Helpers;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class LoanService : ILoanService
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;
        private readonly ILogger<LoanService> _logger;
        private readonly INotificationService _notificationService;

        public LoanService(AppDbContext context, IMapper mapper, ILogger<LoanService> logger, INotificationService notificationService)
        {
            _context = context;
            _mapper = mapper;
            _logger = logger;
            _notificationService = notificationService;
        }

        public async Task<List<LoanTypeDto>> GetLoanTypesAsync()
        {
            var loanTypes = await _context.LoanTypes
                .OrderBy(lt => lt.LoanName)
                .ToListAsync();

            return _mapper.Map<List<LoanTypeDto>>(loanTypes);
        }

        public async Task<LoanResponseDto> ApplyForLoanAsync(int userId, LoanApplyDto dto)
        {
            // Verify the account belongs to the user
            var account = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == dto.AccountId && a.UserId == userId);

            if (account == null)
                throw new KeyNotFoundException("Account not found.");

            if (!account.IsActive)
                throw new InvalidOperationException("Account is not active.");

            // Get loan type for interest rate
            var loanType = await _context.LoanTypes.FindAsync(dto.LoanTypeId);
            if (loanType == null)
                throw new KeyNotFoundException("Loan type not found.");

            if (dto.TenureMonths > loanType.MaxTenureMonths)
                throw new InvalidOperationException($"Tenure cannot exceed {loanType.MaxTenureMonths} months for {loanType.LoanName}.");

            if (dto.LoanAmount <= 0)
                throw new InvalidOperationException("Loan amount must be greater than zero.");

            if (loanType.MinLoanAmount.HasValue && dto.LoanAmount < loanType.MinLoanAmount.Value)
                throw new InvalidOperationException($"Minimum loan amount for {loanType.LoanName} is ₹{loanType.MinLoanAmount.Value:N2}.");

            if (loanType.MaxLoanAmount.HasValue && dto.LoanAmount > loanType.MaxLoanAmount.Value)
                throw new InvalidOperationException($"Maximum loan amount for {loanType.LoanName} is ₹{loanType.MaxLoanAmount.Value:N2}.");

            var loan = _mapper.Map<Loan>(dto);
            loan.InterestRate = loanType.InterestRate;
            loan.AppliedDate = DateTimeHelper.Now;
            loan.Status = "Pending";
            loan.UserId = userId;

            _context.Loans.Add(loan);
            await _context.SaveChangesAsync();

            // Generate realistic loan reference ID
            loan.LoanRefId = ReferenceIdGenerator.Generate("LN", loan.LoanId);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Loan application submitted: LoanId {LoanId}, Type {LoanType}, Amount ₹{Amount}, UserId {UserId}", loan.LoanId, loanType.LoanName, dto.LoanAmount, userId);

            // Notify employees about new loan application
            var loanUser = await _context.Users.FindAsync(userId);
            if (loanUser != null)
                await _notificationService.NotifyNewLoanApplicationAsync(
                    $"{loanUser.FirstName} {loanUser.LastName}", dto.LoanAmount, loanType.LoanName);

            // Reload for response mapping
            var createdLoan = await _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .FirstAsync(l => l.LoanId == loan.LoanId);

            var result = _mapper.Map<LoanResponseDto>(createdLoan);

            // Calculate EMI for display
            decimal monthlyInterestRate = loan.InterestRate / 12 / 100;
            int tenure = loan.TenureMonths;
            if (monthlyInterestRate > 0)
            {
                double factor = Math.Pow((double)(1 + monthlyInterestRate), tenure);
                result.EMI = Math.Round(loan.LoanAmount * monthlyInterestRate * (decimal)factor / ((decimal)factor - 1), 2);
            }
            else
            {
                result.EMI = Math.Round(loan.LoanAmount / tenure, 2);
            }

            return result;
        }

        public async Task<List<LoanResponseDto>> GetMyLoansAsync(int userId, LoanFilterDto filter)
        {
            var query = _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .Where(l => l.UserId == userId)
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(l => l.LoanType.LoanName.Contains(filter.SearchTerm) || l.Account.AccountNumber.Contains(filter.SearchTerm));

            if (!string.IsNullOrEmpty(filter.LoanType))
                query = query.Where(l => l.LoanType.LoanName.ToLower().Contains(filter.LoanType.ToLower()));

            if (!string.IsNullOrEmpty(filter.Status))
                query = query.Where(l => l.Status.ToLower() == filter.Status.ToLower());

            if (filter.MinAmount.HasValue)
                query = query.Where(l => l.LoanAmount >= filter.MinAmount.Value);

            if (filter.MaxAmount.HasValue)
                query = query.Where(l => l.LoanAmount <= filter.MaxAmount.Value);

            query = filter.SortBy?.ToLower() switch
            {
                "amount" => filter.SortDescending ? query.OrderByDescending(l => l.LoanAmount) : query.OrderBy(l => l.LoanAmount),
                "interestrate" => filter.SortDescending ? query.OrderByDescending(l => l.InterestRate) : query.OrderBy(l => l.InterestRate),
                _ => filter.SortDescending ? query.OrderByDescending(l => l.AppliedDate) : query.OrderBy(l => l.AppliedDate)
            };

            var loans = await query.ToListAsync();

            return loans.Select(loan =>
            {
                var dto = _mapper.Map<LoanResponseDto>(loan);
                // Calculate EMI
                decimal monthlyInterestRate = loan.InterestRate / 12 / 100;
                int tenure = loan.TenureMonths;
                if (monthlyInterestRate > 0)
                {
                    double factor = Math.Pow((double)(1 + monthlyInterestRate), tenure);
                    dto.EMI = Math.Round(loan.LoanAmount * monthlyInterestRate * (decimal)factor / ((decimal)factor - 1), 2);
                }
                else
                {
                    dto.EMI = Math.Round(loan.LoanAmount / tenure, 2);
                }
                return dto;
            }).ToList();
        }

        public async Task<List<LoanRepaymentDto>> GetLoanRepaymentScheduleAsync(int userId, int loanId)
        {
            var loan = await _context.Loans
                .FirstOrDefaultAsync(l => l.LoanId == loanId && l.UserId == userId);

            if (loan == null)
                throw new KeyNotFoundException("Loan not found.");

            var repayments = await _context.LoanRepayments
                .Where(r => r.LoanId == loanId)
                .OrderBy(r => r.EMI_Number)
                .ToListAsync();

            return _mapper.Map<List<LoanRepaymentDto>>(repayments);
        }

        public async Task<LoanRepaymentDto> PayEmiAsync(int userId, int loanId, int emiNumber, string password)
        {
            await VerifyPasswordAsync(userId, password);

            // Validate loan ownership
            var loan = await _context.Loans
                .Include(l => l.Account)
                .Include(l => l.LoanType)
                .FirstOrDefaultAsync(l => l.LoanId == loanId && l.UserId == userId);

            if (loan == null)
                throw new KeyNotFoundException("Loan not found or does not belong to you.");

            if (loan.Status == "Pending")
                throw new InvalidOperationException("Loan is still pending approval. EMI payment is not allowed yet.");

            if (loan.Status == "Rejected")
                throw new InvalidOperationException("Loan has been rejected. No EMI payment is required.");

            if (loan.Status == "Closed")
                throw new InvalidOperationException("Loan is already closed. All EMIs have been paid.");

            if (loan.Status != "Disbursed")
                throw new InvalidOperationException($"Loan is in '{loan.Status}' status. EMI payment is only allowed for disbursed loans.");

            // Validate EMI number
            var repayment = await _context.LoanRepayments
                .FirstOrDefaultAsync(r => r.LoanId == loanId && r.EMI_Number == emiNumber);

            if (repayment == null)
                throw new KeyNotFoundException($"EMI #{emiNumber} not found for this loan. Valid EMI numbers are 1 to {loan.TenureMonths}.");

            if (repayment.IsPaid)
                throw new InvalidOperationException($"EMI #{emiNumber} has already been paid on {repayment.PaymentDate:dd-MMM-yyyy}.");

            // Check if previous EMIs are unpaid (enforce sequential payment)
            var unpaidPreviousEmi = await _context.LoanRepayments
                .Where(r => r.LoanId == loanId && r.EMI_Number < emiNumber && !r.IsPaid)
                .OrderBy(r => r.EMI_Number)
                .FirstOrDefaultAsync();

            if (unpaidPreviousEmi != null)
                throw new InvalidOperationException($"EMI #{unpaidPreviousEmi.EMI_Number} is still unpaid. Please pay EMIs in order.");

            // Validate account
            var account = loan.Account;

            if (!account.IsActive)
                throw new InvalidOperationException("The linked account is not active. Please contact the bank.");

            if (account.AvailableBalance < repayment.AmountPaid)
                throw new InvalidOperationException(
                    $"Insufficient balance. EMI amount: ₹{repayment.AmountPaid}, Available balance: ₹{account.AvailableBalance}.");

            using var transaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // Deduct from account
                account.Balance -= repayment.AmountPaid;
                account.AvailableBalance -= repayment.AmountPaid;

                // Mark EMI as paid
                repayment.IsPaid = true;
                repayment.PaymentDate = DateTimeHelper.Now;

                // Create transaction record
                var txnRecord = new Transaction
                {
                    Amount = repayment.AmountPaid,
                    TransactionType = "LoanRepayment",
                    TransactionDate = DateTimeHelper.Now,
                    Status = "Completed",
                    Remarks = $"Loan #{loanId} ({loan.LoanType.LoanName}) — EMI #{emiNumber} of {loan.TenureMonths} paid",
                    FromAccountId = account.AccountId
                };
                _context.Transactions.Add(txnRecord);

                // Check if all EMIs are paid → close the loan
                var totalEmis = await _context.LoanRepayments.CountAsync(r => r.LoanId == loanId);
                var paidEmis = await _context.LoanRepayments.CountAsync(r => r.LoanId == loanId && r.IsPaid);

                // +1 because current one is being marked but not yet saved
                if (paidEmis + 1 >= totalEmis)
                {
                    loan.Status = "Closed";
                }

                await _context.SaveChangesAsync();

                // Generate realistic reference IDs for the transaction and repayment
                txnRecord.TransactionRefId = ReferenceIdGenerator.Generate("TXN", txnRecord.TransactionId);
                if (string.IsNullOrEmpty(repayment.RepaymentRefId))
                    repayment.RepaymentRefId = ReferenceIdGenerator.Generate("RPY", repayment.LoanRepaymentId);
                
                await _context.SaveChangesAsync();
                await transaction.CommitAsync();
            }
            catch
            {
                await transaction.RollbackAsync();
                throw;
            }

            _logger.LogInformation("EMI #{EmiNumber} paid for Loan #{LoanId}, Amount ₹{Amount}, UserId {UserId}", emiNumber, loanId, repayment.AmountPaid, userId);

            // Notify customer about EMI payment
            var emiUser = await _context.Users.FindAsync(userId);
            var emiLoanType = await _context.LoanTypes.FindAsync(loan.LoanTypeId);
            if (emiUser != null)
                await _notificationService.NotifyEmiPaidAsync(
                    emiUser.Email, $"{emiUser.FirstName} {emiUser.LastName}", emiNumber, repayment.AmountPaid, emiLoanType?.LoanName ?? "Loan", loanId);

            return _mapper.Map<LoanRepaymentDto>(repayment);
        }

        public async Task<object> GetLoanSummaryAsync(int userId, int loanId)
        {
            var loan = await _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .FirstOrDefaultAsync(l => l.LoanId == loanId && l.UserId == userId);

            if (loan == null)
                throw new KeyNotFoundException("Loan not found or does not belong to you.");

            var repayments = await _context.LoanRepayments
                .Where(r => r.LoanId == loanId)
                .OrderBy(r => r.EMI_Number)
                .ToListAsync();

            var paidCount = repayments.Count(r => r.IsPaid);
            var totalCount = repayments.Count;
            var totalPaid = repayments.Where(r => r.IsPaid).Sum(r => r.AmountPaid);
            var totalRemaining = repayments.Where(r => !r.IsPaid).Sum(r => r.AmountPaid);
            var nextEmi = repayments.FirstOrDefault(r => !r.IsPaid);

            return new
            {
                loan.LoanId,
                loan.LoanRefId,
                LoanType = loan.LoanType.LoanName,
                loan.LoanAmount,
                loan.InterestRate,
                loan.TenureMonths,
                loan.Status,
                AccountNumber = loan.Account.AccountNumber,
                TotalEMIs = totalCount,
                PaidEMIs = paidCount,
                RemainingEMIs = totalCount - paidCount,
                TotalAmountPaid = totalPaid,
                TotalAmountRemaining = totalRemaining,
                NextEMI = nextEmi != null ? new
                {
                    nextEmi.EMI_Number,
                    Amount = nextEmi.AmountPaid,
                    DueDate = nextEmi.PaymentDate
                } : null
            };
        }

        private async Task VerifyPasswordAsync(int userId, string password)
        {
            if (string.IsNullOrWhiteSpace(password))
                throw new UnauthorizedAccessException("Password cannot be empty.");

            var user = await _context.Users.FindAsync(userId);
            if (user == null || !BCrypt.Net.BCrypt.Verify(password, user.PasswordHash))
                throw new UnauthorizedAccessException("Invalid password.");
        }
    }
}
