using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.Helpers;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class EmployeeService : IEmployeeService
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;
        private readonly IAuditService _auditService;
        private readonly ILogger<EmployeeService> _logger;
        private readonly INotificationService _notificationService;

        public EmployeeService(AppDbContext context, IMapper mapper, IAuditService auditService, ILogger<EmployeeService> logger, INotificationService notificationService)
        {
            _context = context;
            _mapper = mapper;
            _auditService = auditService;
            _logger = logger;
            _notificationService = notificationService;
        }

        // ───────────────────── ACCOUNT OPERATIONS ─────────────────────

        public async Task<List<PendingAccountDetailDto>> GetPendingAccountsAsync(AccountFilterDto filter)
        {
            var query = _context.Accounts
                .Include(a => a.Branch)
                .Include(a => a.User)
                    .ThenInclude(u => u.CustomerDetail)
                .Include(a => a.FundingAccount)
                .Where(a => !a.IsActive && !a.IsCloseRequested && !a.CloseRequestedDate.HasValue)
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(a => a.AccountNumber.Contains(filter.SearchTerm) || a.User.FirstName.Contains(filter.SearchTerm) || a.User.LastName.Contains(filter.SearchTerm));

            if (!string.IsNullOrEmpty(filter.AccountType))
                query = query.Where(a => a.AccountType.ToLower() == filter.AccountType.ToLower());

            query = filter.SortBy?.ToLower() switch
            {
                "accountnumber" => filter.SortDescending ? query.OrderByDescending(a => a.AccountNumber) : query.OrderBy(a => a.AccountNumber),
                _ => filter.SortDescending ? query.OrderByDescending(a => a.CreatedAt) : query.OrderBy(a => a.CreatedAt)
            };

            var accounts = await query.ToListAsync();

            var result = new List<PendingAccountDetailDto>();

            foreach (var account in accounts)
            {
                var user = account.User;
                var customerDetail = user.CustomerDetail;

                // Count total and active accounts for this customer
                var totalAccounts = await _context.Accounts.CountAsync(a => a.UserId == user.UserId);
                var activeAccounts = await _context.Accounts.CountAsync(a => a.UserId == user.UserId && a.IsActive);

                // Calculate age from DOB
                var today = DateTimeHelper.Now.Date;
                var dob = user.DateOfBirth;
                int age = today.Year - dob.Year;
                if (dob > today.AddYears(-age)) age--;

                result.Add(new PendingAccountDetailDto
                {
                    // Account Info
                    AccountId = account.AccountId,
                    AccountNumber = account.AccountNumber,
                    AccountType = account.AccountType,
                    Balance = account.Balance,
                    NomineeDetails = account.NomineeDetails,
                    BranchName = account.Branch.BranchName,
                    IFSCCode = account.Branch.IFSCCode,
                    CreatedAt = account.CreatedAt,

                    // Customer Info
                    CustomerId = user.UserId,
                    CustomerName = $"{user.FirstName} {user.LastName}",
                    Email = user.Email,
                    PhoneNumber = user.PhoneNumber,
                    Gender = user.Gender,
                    DateOfBirth = user.DateOfBirth,
                    Age = age,

                    // KYC Details
                    PANNumber = customerDetail?.PANNumber,
                    AadhaarNumber = customerDetail?.AadhaarNumber,

                    // Address Details
                    Address = customerDetail?.Address,
                    City = customerDetail?.City,
                    State = customerDetail?.State,
                    Pincode = customerDetail?.Pincode,
                    Nationality = customerDetail?.Nationality,

                    // Account History
                    TotalAccounts = totalAccounts,
                    ActiveAccounts = activeAccounts,

                    // Deposit Info
                    InitialDeposit = account.InitialDeposit,
                    FundingAccountNumber = account.FundingAccount?.AccountNumber,
                    DepositType = account.FundingAccountId.HasValue ? "InternalTransfer" : "CashDeposit"
                });
            }

            return result;
        }

        public async Task<string> ApproveAccountAsync(int accountId, int empUserId)
        {
            var account = await _context.Accounts
                .Include(a => a.User)
                .Include(a => a.FundingAccount)
                .FirstOrDefaultAsync(a => a.AccountId == accountId);

            if (account == null)
                throw new KeyNotFoundException("Account not found.");

            if (account.IsActive)
                throw new InvalidOperationException("Account is already active.");

            // Get employee details for remarks
            var employee = await _context.Users.FindAsync(empUserId);
            var employeeName = employee != null ? $"{employee.FirstName} {employee.LastName}" : $"Employee#{empUserId}";

            account.IsActive = true;

            // ── Process Initial Deposit ──
            if (account.InitialDeposit > 0)
            {
                if (account.FundingAccountId.HasValue && account.FundingAccount != null)
                {
                    // Scenario 1: Internal transfer from existing account
                    var fundingAccount = account.FundingAccount;

                    // Debit source account (release blocked amount)
                    fundingAccount.Balance -= account.InitialDeposit;
                    fundingAccount.BlockedBalance -= account.InitialDeposit;

                    // Credit new account
                    account.Balance = account.InitialDeposit;
                    account.AvailableBalance = account.InitialDeposit;

                    // Create transaction record
                    var transaction = new Transaction
                    {
                        Amount = account.InitialDeposit,
                        TransactionType = "InitialDeposit",
                        TransactionDate = DateTimeHelper.Now,
                        Status = "Completed",
                        Remarks = $"Initial deposit of ₹{account.InitialDeposit} transferred from account {fundingAccount.AccountNumber} for new account {account.AccountNumber}",
                        FromAccountId = fundingAccount.AccountId,
                        ToAccountId = account.AccountId
                    };
                    _context.Transactions.Add(transaction);

                    _logger.LogInformation("Initial deposit ₹{Amount} transferred from Account {SourceAcc} to new Account {NewAcc}",
                        account.InitialDeposit, fundingAccount.AccountNumber, account.AccountNumber);
                }
                else
                {
                    // Scenario 2: Cash deposit by employee (first-time customer)
                    account.Balance = account.InitialDeposit;
                    account.AvailableBalance = account.InitialDeposit;

                    // Create transaction record
                    var transaction = new Transaction
                    {
                        Amount = account.InitialDeposit,
                        TransactionType = "Deposit",
                        TransactionDate = DateTimeHelper.Now,
                        Status = "Completed",
                        Remarks = $"Initial cash deposit of ₹{account.InitialDeposit} for account {account.AccountNumber} — deposited by {employeeName}",
                        FromAccountId = account.AccountId
                    };
                    _context.Transactions.Add(transaction);

                    _logger.LogInformation("Initial cash deposit ₹{Amount} for Account {AccNum} by Employee {EmpName}",
                        account.InitialDeposit, account.AccountNumber, employeeName);
                }
            }

            await _context.SaveChangesAsync();

            // Generate realistic reference IDs for any transactions created during approval
            var newTransactions = _context.ChangeTracker.Entries<Transaction>()
                .Where(e => e.Entity.TransactionRefId == null && e.Entity.TransactionId > 0)
                .Select(e => e.Entity)
                .ToList();
            foreach (var txn in newTransactions)
                txn.TransactionRefId = ReferenceIdGenerator.Generate("TXN", txn.TransactionId);

            // Generate reference IDs for any new repayments
            var newRepayments = _context.ChangeTracker.Entries<LoanRepayment>()
                .Where(e => e.Entity.RepaymentRefId == null && e.Entity.LoanRepaymentId > 0)
                .Select(e => e.Entity)
                .ToList();
            foreach (var rep in newRepayments)
                rep.RepaymentRefId = ReferenceIdGenerator.Generate("RPY", rep.LoanRepaymentId);

            if (newTransactions.Any() || newRepayments.Any())
                await _context.SaveChangesAsync();

            await _auditService.LogActionAsync(empUserId, "Approve", "Account",
                $"Account {account.AccountNumber} approved for {account.User.FirstName} {account.User.LastName}. Initial deposit: ₹{account.InitialDeposit}");

            _logger.LogInformation("Account {AccountNumber} approved by Employee {EmpId}", account.AccountNumber, empUserId);

            await _notificationService.NotifyAccountApprovedAsync(
                account.User.Email, $"{account.User.FirstName} {account.User.LastName}", account.AccountNumber);

            return $"Account {account.AccountNumber} approved successfully. Initial deposit of ₹{account.InitialDeposit} has been credited.";
        }

        public async Task<string> RejectAccountAsync(int accountId, int empUserId)
        {
            var account = await _context.Accounts
                .Include(a => a.User)
                .Include(a => a.FundingAccount)
                .FirstOrDefaultAsync(a => a.AccountId == accountId);

            if (account == null)
                throw new KeyNotFoundException("Account not found.");

            if (account.IsActive)
                throw new InvalidOperationException("Cannot reject an active account.");

            // Release blocked funds if funded from an existing account
            if (account.FundingAccountId.HasValue && account.FundingAccount != null && account.InitialDeposit > 0)
            {
                var fundingAccount = account.FundingAccount;
                fundingAccount.AvailableBalance += account.InitialDeposit;
                fundingAccount.BlockedBalance -= account.InitialDeposit;

                _logger.LogInformation("Released blocked ₹{Amount} back to Account {AccNum} due to rejection of Account {RejectedAcc}",
                    account.InitialDeposit, fundingAccount.AccountNumber, account.AccountNumber);
            }

            var accountNumber = account.AccountNumber;
            var customerName = $"{account.User.FirstName} {account.User.LastName}";

            _context.Accounts.Remove(account);
            await _context.SaveChangesAsync();

            await _auditService.LogActionAsync(empUserId, "Reject", "Account",
                $"Account {accountNumber} rejected for {customerName}");

            _logger.LogInformation("Account {AccountNumber} rejected by Employee {EmpId}", accountNumber, empUserId);

            return $"Account {accountNumber} rejected and removed.";
        }

        public async Task<List<AccountResponseDto>> GetClosureRequestsAsync(AccountFilterDto filter)
        {
            var query = _context.Accounts
                .Include(a => a.Branch)
                .Include(a => a.User)
                .Where(a => a.IsCloseRequested)
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(a => a.AccountNumber.Contains(filter.SearchTerm) || a.User.FirstName.Contains(filter.SearchTerm) || a.User.LastName.Contains(filter.SearchTerm));

            if (!string.IsNullOrEmpty(filter.AccountType))
                query = query.Where(a => a.AccountType.ToLower() == filter.AccountType.ToLower());

            query = filter.SortBy?.ToLower() switch
            {
                "balance" => filter.SortDescending ? query.OrderByDescending(a => a.Balance) : query.OrderBy(a => a.Balance),
                "accountnumber" => filter.SortDescending ? query.OrderByDescending(a => a.AccountNumber) : query.OrderBy(a => a.AccountNumber),
                _ => filter.SortDescending ? query.OrderByDescending(a => a.CloseRequestedDate) : query.OrderBy(a => a.CloseRequestedDate)
            };

            var accounts = await query.ToListAsync();

            return _mapper.Map<List<AccountResponseDto>>(accounts);
        }

        public async Task<string> ProcessAccountClosureAsync(int accountId, int empUserId)
        {
            var account = await _context.Accounts
                .Include(a => a.User)
                .FirstOrDefaultAsync(a => a.AccountId == accountId);

            if (account == null)
                throw new KeyNotFoundException("Account not found.");

            if (!account.IsCloseRequested)
                throw new InvalidOperationException("No closure request found for this account.");

            if (account.Balance > 0 || account.BlockedBalance > 0)
                throw new InvalidOperationException(
                    $"Account still has balance (₹{account.Balance}) or blocked funds (₹{account.BlockedBalance}). Balance must be zero before closure.");

            account.IsActive = false;
            account.IsCloseRequested = false;
            await _context.SaveChangesAsync();

            await _auditService.LogActionAsync(empUserId, "Close", "Account",
                $"Account {account.AccountNumber} closed for {account.User.FirstName} {account.User.LastName}");

            return $"Account {account.AccountNumber} closed successfully.";
        }

        // ───────────────────── LOAN OPERATIONS ─────────────────────

        public async Task<List<LoanResponseDto>> GetPendingLoansAsync(LoanFilterDto filter)
        {
            var query = _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .Include(l => l.User)
                .Where(l => l.Status == "Pending")
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(l => l.LoanType.LoanName.Contains(filter.SearchTerm) || l.Account.AccountNumber.Contains(filter.SearchTerm) || l.User.FirstName.Contains(filter.SearchTerm));

            if (!string.IsNullOrEmpty(filter.LoanType))
                query = query.Where(l => l.LoanType.LoanName.ToLower().Contains(filter.LoanType.ToLower()));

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

        public async Task<string> ApproveLoanAsync(int empUserId, LoanApprovalDto dto)
        {
            var loan = await _context.Loans
                .Include(l => l.User)
                .Include(l => l.LoanType)
                .FirstOrDefaultAsync(l => l.LoanId == dto.LoanId);

            if (loan == null)
                throw new KeyNotFoundException("Loan not found.");

            if (loan.Status != "Pending")
                throw new InvalidOperationException($"Loan cannot be processed. Current status: {loan.Status}");

            if (dto.IsApproved)
            {
                loan.Status = "Approved";
                loan.ApprovedDate = DateTimeHelper.Now;
                await _context.SaveChangesAsync();

                await _auditService.LogActionAsync(empUserId, "Approve", "Loan",
                    $"Loan #{loan.LoanId} (₹{loan.LoanAmount}) approved for {loan.User.FirstName} {loan.User.LastName}. {dto.Remarks ?? ""}");

                _logger.LogInformation("Loan #{LoanId} approved by Employee {EmpId}", loan.LoanId, empUserId);

                await _notificationService.NotifyLoanApprovedAsync(
                    loan.User.Email, $"{loan.User.FirstName} {loan.User.LastName}", loan.LoanAmount, loan.LoanType.LoanName);

                return "Loan approved successfully. It is now ready for disbursement.";
            }
            else
            {
                loan.Status = "Rejected";
                loan.RejectionReason = dto.Remarks ?? "N/A";
                await _context.SaveChangesAsync();

                await _auditService.LogActionAsync(empUserId, "Reject", "Loan",
                    $"Loan #{loan.LoanId} (₹{loan.LoanAmount}) rejected for {loan.User.FirstName} {loan.User.LastName}. Reason: {dto.Remarks ?? "N/A"}");

                await _notificationService.NotifyLoanRejectedAsync(
                    loan.User.Email, $"{loan.User.FirstName} {loan.User.LastName}", loan.LoanType.LoanName, dto.Remarks);

                return $"Loan rejected. Reason: {dto.Remarks ?? "N/A"}";
            }
        }

        public async Task<LoanResponseDto> DisburseLoanAsync(int empUserId, int loanId)
        {
            var loan = await _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .Include(l => l.User)
                .FirstOrDefaultAsync(l => l.LoanId == loanId);

            if (loan == null)
                throw new KeyNotFoundException("Loan not found.");

            if (loan.Status != "Approved")
                throw new InvalidOperationException($"Only approved loans can be disbursed. Current status: {loan.Status}");

            // Generate EMI repayment schedule variables out of scope
            decimal monthlyInterestRate = loan.InterestRate / 12 / 100;
            int tenure = loan.TenureMonths;
            decimal emi;

            using var dbTransaction = await _context.Database.BeginTransactionAsync();
            try
            {
                // Credit loan amount to account
                loan.Account.Balance += loan.LoanAmount;
                loan.Account.AvailableBalance += loan.LoanAmount;

                loan.Status = "Disbursed";
                loan.DisbursedDate = DateTimeHelper.Now;

                if (monthlyInterestRate > 0)
                {
                    double factor = Math.Pow((double)(1 + monthlyInterestRate), tenure);
                    emi = loan.LoanAmount * monthlyInterestRate * (decimal)factor / ((decimal)factor - 1);
                }
                else
                {
                    emi = loan.LoanAmount / tenure;
                }

                emi = Math.Round(emi, 2);

                for (int i = 1; i <= tenure; i++)
                {
                    var repayment = new LoanRepayment
                    {
                        AmountPaid = emi,
                        PaymentDate = DateTimeHelper.Now.AddMonths(i),
                        EMI_Number = i,
                        IsPaid = false,
                        LoanId = loan.LoanId
                    };
                    _context.LoanRepayments.Add(repayment);
                }

                // Create a transaction record for the disbursement
                var transaction = new Transaction
                {
                    Amount = loan.LoanAmount,
                    TransactionType = "LoanDisbursement",
                    TransactionDate = DateTimeHelper.Now,
                    Status = "Completed",
                    Remarks = $"Loan #{loan.LoanId} ({loan.LoanType.LoanName}) — ₹{loan.LoanAmount} disbursed",
                    FromAccountId = loan.AccountId
                };
                _context.Transactions.Add(transaction);

                await _context.SaveChangesAsync();

                // Generate realistic reference IDs for transaction and repayments
                if (transaction.TransactionRefId == null)
                    transaction.TransactionRefId = ReferenceIdGenerator.Generate("TXN", transaction.TransactionId);

                var disbursedRepayments = await _context.LoanRepayments
                    .Where(r => r.LoanId == loan.LoanId && r.RepaymentRefId == null)
                    .ToListAsync();
                foreach (var rep in disbursedRepayments)
                    rep.RepaymentRefId = ReferenceIdGenerator.Generate("RPY", rep.LoanRepaymentId);

                await _context.SaveChangesAsync();
                await dbTransaction.CommitAsync();
            }
            catch
            {
                await dbTransaction.RollbackAsync();
                throw;
            }

            await _auditService.LogActionAsync(empUserId, "Disburse", "Loan",
                $"Loan #{loan.LoanId} (₹{loan.LoanAmount}) disbursed to account {loan.Account.AccountNumber}. EMI: ₹{emi} x {tenure} months");

            _logger.LogInformation("Loan #{LoanId} (₹{Amount}) disbursed to Account {AccNum}, EMI: ₹{EMI} x {Tenure} months, by Employee {EmpId}", loan.LoanId, loan.LoanAmount, loan.Account.AccountNumber, emi, tenure, empUserId);

            await _notificationService.NotifyLoanDisbursedAsync(
                loan.User.Email, $"{loan.User.FirstName} {loan.User.LastName}", loan.LoanAmount, loan.Account.AccountNumber, emi, tenure);

            var result = _mapper.Map<LoanResponseDto>(loan);
            result.EMI = emi;
            return result;
        }

        // ───────────────────── LOAN VIEWING (Employee) ─────────────────────

        public async Task<List<LoanResponseDto>> GetAllLoansAsync(LoanFilterDto filter)
        {
            var query = _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .Include(l => l.User)
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(l => l.LoanType.LoanName.Contains(filter.SearchTerm) || l.Account.AccountNumber.Contains(filter.SearchTerm) || l.User.FirstName.Contains(filter.SearchTerm));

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

        public async Task<object> GetLoanDetailAsync(int loanId)
        {
            var loan = await _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .Include(l => l.User)
                .FirstOrDefaultAsync(l => l.LoanId == loanId);

            if (loan == null)
                throw new KeyNotFoundException("Loan not found.");

            var repayments = await _context.LoanRepayments
                .Where(r => r.LoanId == loanId)
                .OrderBy(r => r.EMI_Number)
                .ToListAsync();

            var paidCount = repayments.Count(r => r.IsPaid);
            var totalCount = repayments.Count;

            // Calculate EMI
            decimal monthlyInterestRate = loan.InterestRate / 12 / 100;
            int tenure = loan.TenureMonths;
            decimal emi;
            if (monthlyInterestRate > 0)
            {
                double factor = Math.Pow((double)(1 + monthlyInterestRate), tenure);
                emi = Math.Round(loan.LoanAmount * monthlyInterestRate * (decimal)factor / ((decimal)factor - 1), 2);
            }
            else
            {
                emi = Math.Round(loan.LoanAmount / tenure, 2);
            }

            return new
            {
                loan.LoanId,
                loan.LoanRefId,
                LoanType = loan.LoanType.LoanName,
                loan.LoanAmount,
                loan.InterestRate,
                loan.TenureMonths,
                loan.Status,
                loan.AppliedDate,
                loan.ApprovedDate,
                loan.DisbursedDate,
                AccountNumber = loan.Account.AccountNumber,
                CustomerName = $"{loan.User.FirstName} {loan.User.LastName}",
                CustomerEmail = loan.User.Email,
                EMI = emi,
                TotalEMIs = totalCount,
                PaidEMIs = paidCount,
                RemainingEMIs = totalCount - paidCount,
                TotalAmountPaid = repayments.Where(r => r.IsPaid).Sum(r => r.AmountPaid),
                TotalAmountRemaining = repayments.Where(r => !r.IsPaid).Sum(r => r.AmountPaid),
                Repayments = repayments.Select(r => new
                {
                    r.EMI_Number,
                    Amount = r.AmountPaid,
                    r.PaymentDate,
                    r.IsPaid
                })
            };
        }

        public async Task<List<LoanResponseDto>> GetCustomerLoansAsync(int customerId, LoanFilterDto filter)
        {
            var customer = await _context.Users.FindAsync(customerId);
            if (customer == null)
                throw new KeyNotFoundException("Customer not found.");

            var query = _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .Where(l => l.UserId == customerId)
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

        // ───────────────────── FINANCIAL SUMMARY FOR LOAN APPROVAL ─────────────────────

        public async Task<object> GetCustomerFinancialSummaryAsync(int loanId)
        {
            var loan = await _context.Loans
                .Include(l => l.User)
                .Include(l => l.Account)
                .Include(l => l.LoanType)
                .FirstOrDefaultAsync(l => l.LoanId == loanId);

            if (loan == null)
                throw new KeyNotFoundException("Loan not found.");

            if (loan.Status != "Pending")
                throw new InvalidOperationException($"Financial summary is only available for pending loans. Current status: {loan.Status}");

            var account = loan.Account;
            var user = loan.User;

            // Fetch all completed transactions for this account
            var transactions = await _context.Transactions
                .Where(t => (t.FromAccountId == account.AccountId || t.ToAccountId == account.AccountId)
                            && t.Status == "Completed")
                .ToListAsync();

            // Calculate inbound (credits to this account)
            var inboundTransactions = transactions
                .Where(t => t.ToAccountId == account.AccountId
                    || (t.FromAccountId == account.AccountId && t.TransactionType == "Deposit"))
                .ToList();

            decimal totalInbound = inboundTransactions.Sum(t => t.Amount);

            // Calculate outbound (debits from this account)
            var outboundTransactions = transactions
                .Where(t => t.FromAccountId == account.AccountId
                    && t.TransactionType != "Deposit")
                .ToList();

            decimal totalOutbound = outboundTransactions.Sum(t => t.Amount);

            decimal netFlow = totalInbound - totalOutbound;

            // Last transaction date
            DateTime? lastTransactionDate = transactions.Any()
                ? transactions.Max(t => t.TransactionDate)
                : null;

            // Account age
            int accountAgeDays = (int)(DateTimeHelper.Now - account.CreatedAt).TotalDays;

            // Existing active loans (Approved or Disbursed)
            var existingLoans = await _context.Loans
                .Where(l => l.UserId == user.UserId
                    && l.LoanId != loanId
                    && (l.Status == "Approved" || l.Status == "Disbursed"))
                .ToListAsync();

            int existingActiveLoans = existingLoans.Count;
            decimal existingLoanTotalAmount = existingLoans.Sum(l => l.LoanAmount);

            // Calculate EMI for the requested loan
            decimal monthlyInterestRate = loan.InterestRate / 12 / 100;
            int tenure = loan.TenureMonths;
            decimal emi;
            if (monthlyInterestRate > 0)
            {
                double factor = Math.Pow((double)(1 + monthlyInterestRate), tenure);
                emi = Math.Round(loan.LoanAmount * monthlyInterestRate * (decimal)factor / ((decimal)factor - 1), 2);
            }
            else
            {
                emi = Math.Round(loan.LoanAmount / tenure, 2);
            }

            // Generate recommendation
            string recommendation;
            string recommendationReason;

            if (netFlow <= 0)
            {
                recommendation = "Not Eligible";
                recommendationReason = $"Customer has a negative net cash flow of ₹{netFlow:N2}. Outbound (₹{totalOutbound:N2}) exceeds inbound (₹{totalInbound:N2}).";
            }
            else if (netFlow < emi * 3)
            {
                recommendation = "Risky";
                recommendationReason = $"Net cash flow (₹{netFlow:N2}) covers less than 3x the EMI (₹{emi:N2}). Repayment capacity may be insufficient.";
            }
            else
            {
                recommendation = "Eligible";
                recommendationReason = $"Net cash flow (₹{netFlow:N2}) comfortably covers the EMI (₹{emi:N2}) with a {Math.Round(netFlow / emi, 1)}x coverage ratio.";
            }

            // Add warning if customer already has active loans
            if (existingActiveLoans > 0)
            {
                recommendationReason += $" Note: Customer has {existingActiveLoans} existing active loan(s) totaling ₹{existingLoanTotalAmount:N2}.";
            }

            // Add warning if account is too new
            if (accountAgeDays < 90)
            {
                recommendationReason += $" Caution: Account is only {accountAgeDays} days old.";
                if (recommendation == "Eligible")
                    recommendation = "Risky";
            }

            return new
            {
                // Customer Info
                CustomerName = $"{user.FirstName} {user.LastName}",
                user.Email,
                user.PhoneNumber,

                // Account Info
                account.AccountNumber,
                account.AccountType,
                account.Balance,
                account.AvailableBalance,
                AccountAgeDays = accountAgeDays,

                // Transaction Analysis
                TotalInbound = totalInbound,
                TotalOutbound = totalOutbound,
                NetFlow = netFlow,
                TotalTransactions = transactions.Count,
                InboundTransactions = inboundTransactions.Count,
                OutboundTransactions = outboundTransactions.Count,
                LastTransactionDate = lastTransactionDate,

                // Existing Loan Exposure
                ExistingActiveLoans = existingActiveLoans,
                ExistingLoanTotalAmount = existingLoanTotalAmount,

                // Requested Loan
                RequestedLoanType = loan.LoanType.LoanName,
                RequestedLoanAmount = loan.LoanAmount,
                RequestedTenureMonths = loan.TenureMonths,
                RequestedEMI = emi,

                // Recommendation
                Recommendation = recommendation,
                RecommendationReason = recommendationReason
            };
        }
    }
}
