using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Reports;
using FinEdgeBank.Helpers;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class ReportService : IReportService
    {
        private readonly AppDbContext _context;
        private readonly ILogger<ReportService> _logger;

        public ReportService(AppDbContext context, ILogger<ReportService> logger)
        {
            _context = context;
            _logger = logger;
        }

        public async Task<AccountStatementDto> GetAccountStatementAsync(
            int userId, int accountId, string period,
            DateTime? fromDate = null, DateTime? toDate = null, int page = 1, int pageSize = 10)
        {
            var account = await _context.Accounts
                .Include(a => a.Branch)
                .Include(a => a.User)
                    .ThenInclude(u => u.CustomerDetail)
                .FirstOrDefaultAsync(a => a.AccountId == accountId && a.UserId == userId);

            if (account == null)
                throw new KeyNotFoundException("Account not found or does not belong to you.");

            var query = _context.Transactions
                .Where(t => t.FromAccountId == accountId || t.ToAccountId == accountId)
                .Where(t => t.Status == "Completed")
                .OrderByDescending(t => t.TransactionDate)
                .AsQueryable();

            string statementPeriod;

            switch (period.ToLower())
            {
                case "last10":
                    query = query.Take(10);
                    statementPeriod = "Last 10 Transactions";
                    break;
                case "last30days":
                    var thirtyDaysAgo = DateTimeHelper.Now.AddDays(-30);
                    query = query.Where(t => t.TransactionDate >= thirtyDaysAgo);
                    statementPeriod = $"Last 30 Days ({thirtyDaysAgo:dd-MMM-yyyy} to {DateTimeHelper.Now:dd-MMM-yyyy})";
                    break;
                case "custom":
                    if (fromDate == null || toDate == null)
                        throw new ArgumentException("Both fromDate and toDate are required for custom period.");
                    query = query.Where(t => t.TransactionDate >= fromDate && t.TransactionDate <= toDate.Value.AddDays(1));
                    statementPeriod = $"{fromDate:dd-MMM-yyyy} to {toDate:dd-MMM-yyyy}";
                    break;
                default:
                    throw new ArgumentException("Invalid period. Use 'last10', 'last30days', or 'custom'.");
            }

            var transactions = await query.ToListAsync();

            var orderedTransactions = transactions.OrderBy(t => t.TransactionDate).ToList();
            decimal runningBalance = account.Balance;

            foreach (var txn in orderedTransactions.AsEnumerable().Reverse())
            {
                if (txn.FromAccountId == accountId && txn.TransactionType != "Deposit")
                    runningBalance += txn.Amount;
                else
                    runningBalance -= txn.Amount;
            }

            var entries = new List<AccountStatementEntryDto>();
            foreach (var txn in orderedTransactions)
            {
                bool isCredit;
                if (txn.FromAccountId == accountId && txn.TransactionType != "Deposit")
                {
                    runningBalance -= txn.Amount;
                    isCredit = false;
                }
                else
                {
                    runningBalance += txn.Amount;
                    isCredit = true;
                }

                entries.Add(new AccountStatementEntryDto
                {
                    TransactionDate = txn.TransactionDate,
                    TransactionType = txn.TransactionType,
                    Amount = txn.Amount,
                    Status = txn.Status,
                    Remarks = txn.Remarks,
                    BalanceAfterTransaction = runningBalance,
                    IsCredit = isCredit
                });
            }

            return new AccountStatementDto
            {
                AccountNumber = account.AccountNumber,
                AccountType = account.AccountType,
                CurrentBalance = account.Balance,
                StatementPeriod = statementPeriod,
                GeneratedAt = DateTimeHelper.Now,
                CustomerName = $"{account.User.FirstName} {account.User.LastName}",
                CustomerEmail = account.User.Email,
                CustomerAddress = account.User.CustomerDetail != null 
                    ? $"{account.User.CustomerDetail.Address}, {account.User.CustomerDetail.City}, {account.User.CustomerDetail.State} - {account.User.CustomerDetail.Pincode}" 
                    : "Address not available",
                BranchName = account.Branch?.BranchName,
                BranchAddress = account.Branch?.Address,
                IFSCCode = account.Branch?.IFSCCode,
                Transactions = PaginationHelper.Paginate(entries, page, pageSize)
            };
        }

        public async Task<TransactionSummaryDto> GetTransactionSummaryAsync(int userId, int accountId)
        {
            var account = await _context.Accounts
                .FirstOrDefaultAsync(a => a.AccountId == accountId && a.UserId == userId);

            if (account == null)
                throw new KeyNotFoundException("Account not found or does not belong to you.");

            var transactions = await _context.Transactions
                .Where(t => (t.FromAccountId == accountId || t.ToAccountId == accountId)
                            && t.Status == "Completed")
                .ToListAsync();

            var deposits = transactions.Where(t =>
                t.TransactionType == "Deposit"
                || (t.ToAccountId == accountId && t.TransactionType != "Deposit")).ToList();

            var withdrawals = transactions.Where(t =>
                t.FromAccountId == accountId && t.TransactionType == "Withdrawal").ToList();

            var transfers = transactions.Where(t =>
                t.FromAccountId == accountId &&
                (t.TransactionType == "SelfTransfer" || t.TransactionType == "BeneficiaryTransfer" || t.TransactionType == "BankTransfer")).ToList();

            var loanRepayments = transactions.Where(t =>
                t.FromAccountId == accountId && t.TransactionType == "LoanRepayment").ToList();

            return new TransactionSummaryDto
            {
                AccountNumber = account.AccountNumber,
                Period = "All Time",
                TotalDeposits = deposits.Sum(t => t.Amount),
                TotalWithdrawals = withdrawals.Sum(t => t.Amount),
                TotalTransfers = transfers.Sum(t => t.Amount),
                TotalLoanRepayments = loanRepayments.Sum(t => t.Amount),
                TotalTransactionCount = transactions.Count,
                DepositCount = deposits.Count,
                WithdrawalCount = withdrawals.Count,
                TransferCount = transfers.Count,
                LoanRepaymentCount = loanRepayments.Count
            };
        }

        public async Task<List<LoanReportDto>> GetLoanReportAsync(int userId)
        {
            var loans = await _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .Include(l => l.LoanRepayments)
                .Where(l => l.UserId == userId)
                .OrderByDescending(l => l.AppliedDate)
                .ToListAsync();

            return loans.Select(loan =>
            {
                var paidEmis = loan.LoanRepayments?.Count(r => r.IsPaid) ?? 0;
                var totalEmis = loan.LoanRepayments?.Count ?? 0;
                var remainingEmis = totalEmis - paidEmis;

                var nextEmiDue = loan.LoanRepayments?
                    .Where(r => !r.IsPaid)
                    .OrderBy(r => r.EMI_Number)
                    .FirstOrDefault()?.PaymentDate;

                decimal monthlyRate = loan.InterestRate / 12 / 100;
                decimal emi;
                if (monthlyRate > 0)
                {
                    double factor = Math.Pow((double)(1 + monthlyRate), loan.TenureMonths);
                    emi = Math.Round(loan.LoanAmount * monthlyRate * (decimal)factor / ((decimal)factor - 1), 2);
                }
                else
                {
                    emi = Math.Round(loan.LoanAmount / loan.TenureMonths, 2);
                }

                return new LoanReportDto
                {
                    LoanId = loan.LoanId,
                    LoanRefId = loan.LoanRefId,
                    LoanType = loan.LoanType.LoanName,
                    LoanAmount = loan.LoanAmount,
                    InterestRate = loan.InterestRate,
                    TenureMonths = loan.TenureMonths,
                    Status = loan.Status,
                    EMI = emi,
                    TotalEMIs = totalEmis,
                    PaidEMIs = paidEmis,
                    RemainingEMIs = remainingEmis,
                    NextEMIDueDate = nextEmiDue,
                    TotalAmountPaid = loan.LoanRepayments?.Where(r => r.IsPaid).Sum(r => r.AmountPaid) ?? 0,
                    TotalAmountRemaining = loan.LoanRepayments?.Where(r => !r.IsPaid).Sum(r => r.AmountPaid) ?? 0,
                    AccountNumber = loan.Account.AccountNumber
                };
            }).ToList();
        }

        public async Task<List<LoanRepaymentHistoryDto>> GetLoanRepaymentHistoryAsync(int userId, int loanId)
        {
            var loan = await _context.Loans
                .Include(l => l.LoanRepayments)
                .FirstOrDefaultAsync(l => l.LoanId == loanId && l.UserId == userId);

            if (loan == null)
                throw new KeyNotFoundException("Loan not found or does not belong to you.");

            return loan.LoanRepayments
                .OrderBy(r => r.EMI_Number)
                .Select(r => new LoanRepaymentHistoryDto
                {
                    EMINumber = r.EMI_Number,
                    PaymentDate = r.PaymentDate,
                    AmountPaid = r.AmountPaid,
                    IsPaid = r.IsPaid,
                    PaymentStatus = r.IsPaid ? "Paid" : "Pending"
                }).ToList();
        }

        public async Task<List<AccountRequestReportDto>> GetAccountRequestsReportAsync(string? status = null)
        {
            var query = _context.Accounts
                .Include(a => a.User)
                .Include(a => a.Branch)
                .AsQueryable();

            switch (status?.ToLower())
            {
                case "pending":
                    query = query.Where(a => !a.IsActive && !a.IsCloseRequested);
                    break;
                case "approved":
                    query = query.Where(a => a.IsActive);
                    break;
                case "rejected":
                    query = query.Where(a => false);
                    break;
            }

            var accounts = await query
                .OrderByDescending(a => a.CreatedAt)
                .ToListAsync();

            return accounts.Select(a => new AccountRequestReportDto
            {
                AccountId = a.AccountId,
                CustomerName = $"{a.User.FirstName} {a.User.LastName}",
                Email = a.User.Email,
                AccountType = a.AccountType,
                BranchName = a.Branch.BranchName,
                RequestDate = a.CreatedAt,
                ApprovalStatus = a.IsActive ? "Approved" : a.IsCloseRequested ? "Closure Requested" : "Pending"
            }).ToList();
        }

        public async Task<List<AccountClosureRequestDto>> GetAccountClosureRequestsAsync()
        {
            var accounts = await _context.Accounts
                .Include(a => a.User)
                .Include(a => a.Branch)
                .Where(a => a.IsCloseRequested)
                .OrderByDescending(a => a.CloseRequestedDate)
                .ToListAsync();

            return accounts.Select(a => new AccountClosureRequestDto
            {
                AccountId = a.AccountId,
                AccountNumber = a.AccountNumber,
                CustomerName = $"{a.User.FirstName} {a.User.LastName}",
                AccountType = a.AccountType,
                Balance = a.Balance,
                CloseRequestedDate = a.CloseRequestedDate,
                BranchName = a.Branch.BranchName
            }).ToList();
        }

        public async Task<AccountStatementDto> GetAccountTransactionsReportAsync(int accountId, string? transactionType = null, int page = 1, int pageSize = 10)
        {
            var account = await _context.Accounts
                .Include(a => a.Branch)
                .FirstOrDefaultAsync(a => a.AccountId == accountId);

            if (account == null)
                throw new KeyNotFoundException("Account not found.");

            var query = _context.Transactions
                .Where(t => t.FromAccountId == accountId || t.ToAccountId == accountId)
                .Where(t => t.Status == "Completed")
                .AsQueryable();

            if (!string.IsNullOrEmpty(transactionType))
            {
                query = query.Where(t => t.TransactionType == transactionType);
            }

            var transactions = await query
                .OrderByDescending(t => t.TransactionDate)
                .ToListAsync();

            var entries = transactions.Select(t =>
            {
                bool isCredit = !(t.FromAccountId == accountId && t.TransactionType != "Deposit");
                return new AccountStatementEntryDto
                {
                    TransactionDate = t.TransactionDate,
                    TransactionType = t.TransactionType,
                    Amount = t.Amount,
                    Status = t.Status,
                    Remarks = t.Remarks,
                    BalanceAfterTransaction = 0,
                    IsCredit = isCredit
                };
            }).ToList();

            return new AccountStatementDto
            {
                AccountNumber = account.AccountNumber,
                AccountType = account.AccountType,
                CurrentBalance = account.Balance,
                StatementPeriod = string.IsNullOrEmpty(transactionType) ? "All Transactions" : $"{transactionType} Transactions",
                GeneratedAt = DateTimeHelper.Now,
                Transactions = PaginationHelper.Paginate(entries, page, pageSize)
            };
        }

        public async Task<DailyTransactionSummaryDto> GetDailyTransactionSummaryAsync(DateTime? date = null)
        {
            var targetDate = date?.Date ?? DateTimeHelper.Now.Date;

            var transactions = await _context.Transactions
                .Where(t => t.TransactionDate.Date == targetDate && t.Status == "Completed")
                .ToListAsync();

            var deposits = transactions.Where(t => t.TransactionType == "Deposit").ToList();
            var withdrawals = transactions.Where(t => t.TransactionType == "Withdrawal").ToList();
            var transfers = transactions.Where(t =>
                t.TransactionType == "SelfTransfer"
                || t.TransactionType == "BeneficiaryTransfer"
                || t.TransactionType == "BankTransfer").ToList();

            return new DailyTransactionSummaryDto
            {
                Date = targetDate,
                TotalDeposits = deposits.Sum(t => t.Amount),
                TotalWithdrawals = withdrawals.Sum(t => t.Amount),
                TotalTransfers = transfers.Sum(t => t.Amount),
                TotalTransactionAmount = transactions.Sum(t => t.Amount),
                TotalTransactionCount = transactions.Count,
                DepositCount = deposits.Count,
                WithdrawalCount = withdrawals.Count,
                TransferCount = transfers.Count
            };
        }

        public async Task<List<LoanApplicationReportDto>> GetLoanApplicationsReportAsync(string? status = null)
        {
            var query = _context.Loans
                .Include(l => l.User)
                .Include(l => l.LoanType)
                .AsQueryable();

            if (!string.IsNullOrEmpty(status))
            {
                query = query.Where(l => l.Status == status);
            }

            var loans = await query
                .OrderByDescending(l => l.AppliedDate)
                .ToListAsync();

            return loans.Select(l => new LoanApplicationReportDto
            {
                LoanId = l.LoanId,
                LoanRefId = l.LoanRefId,
                CustomerName = $"{l.User.FirstName} {l.User.LastName}",
                LoanType = l.LoanType.LoanName,
                RequestedAmount = l.LoanAmount,
                InterestRate = l.InterestRate,
                TenureMonths = l.TenureMonths,
                ApplicationDate = l.AppliedDate,
                Status = l.Status,
                RejectionReason = l.RejectionReason
            }).ToList();
        }

        public async Task<List<LoanDisbursementReportDto>> GetLoanDisbursementReportAsync()
        {
            var loans = await _context.Loans
                .Include(l => l.User)
                .Include(l => l.LoanType)
                .Include(l => l.Account)
                .Where(l => l.Status == "Disbursed")
                .OrderByDescending(l => l.DisbursedDate)
                .ToListAsync();

            return loans.Select(l =>
            {
                decimal monthlyRate = l.InterestRate / 12 / 100;
                decimal emi;
                if (monthlyRate > 0)
                {
                    double factor = Math.Pow((double)(1 + monthlyRate), l.TenureMonths);
                    emi = Math.Round(l.LoanAmount * monthlyRate * (decimal)factor / ((decimal)factor - 1), 2);
                }
                else
                {
                    emi = Math.Round(l.LoanAmount / l.TenureMonths, 2);
                }

                return new LoanDisbursementReportDto
                {
                    LoanId = l.LoanId,
                    LoanRefId = l.LoanRefId,
                    CustomerName = $"{l.User.FirstName} {l.User.LastName}",
                    LoanType = l.LoanType.LoanName,
                    DisbursedAmount = l.LoanAmount,
                    DisbursementDate = l.DisbursedDate,
                    AccountNumber = l.Account.AccountNumber,
                    EMI = emi
                };
            }).ToList();
        }

        public async Task<SystemSummaryDto> GetSystemSummaryAsync()
        {
            var users = await _context.Users.Include(u => u.Role).ToListAsync();
            var accounts = await _context.Accounts.ToListAsync();

            return new SystemSummaryDto
            {
                TotalUsers = users.Count,
                TotalCustomers = users.Count(u => u.Role.RoleName == "Customer"),
                TotalEmployees = users.Count(u => u.Role.RoleName == "Employee"),
                TotalAdmins = users.Count(u => u.Role.RoleName == "Admin"),
                TotalAccounts = accounts.Count,
                ActiveAccounts = accounts.Count(a => a.IsActive),
                InactiveAccounts = accounts.Count(a => !a.IsActive),
                PendingAccountRequests = accounts.Count(a => !a.IsActive && !a.IsCloseRequested),
                ClosureRequests = accounts.Count(a => a.IsCloseRequested),
                GeneratedAt = DateTimeHelper.Now
            };
        }

        public async Task<TransactionOverviewDto> GetTransactionOverviewAsync()
        {
            var transactions = await _context.Transactions
                .Where(t => t.Status == "Completed")
                .ToListAsync();

            return new TransactionOverviewDto
            {
                TotalDeposits = transactions.Where(t => t.TransactionType == "Deposit").Sum(t => t.Amount),
                TotalWithdrawals = transactions.Where(t => t.TransactionType == "Withdrawal").Sum(t => t.Amount),
                TotalTransfers = transactions.Where(t =>
                    t.TransactionType == "SelfTransfer"
                    || t.TransactionType == "BeneficiaryTransfer"
                    || t.TransactionType == "BankTransfer").Sum(t => t.Amount),
                TotalLoanDisbursements = transactions.Where(t => t.TransactionType == "LoanDisbursement").Sum(t => t.Amount),
                TotalLoanRepayments = transactions.Where(t => t.TransactionType == "LoanRepayment").Sum(t => t.Amount),
                TotalTransactionVolume = transactions.Sum(t => t.Amount),
                TotalTransactionCount = transactions.Count,
                GeneratedAt = DateTimeHelper.Now
            };
        }

        public async Task<LoanSystemReportDto> GetLoanSystemReportAsync()
        {
            var loans = await _context.Loans.ToListAsync();

            return new LoanSystemReportDto
            {
                TotalLoansApplied = loans.Count,
                TotalLoansApproved = loans.Count(l => l.Status == "Approved" || l.Status == "Disbursed"),
                TotalLoansRejected = loans.Count(l => l.Status == "Rejected"),
                TotalLoansDisbursed = loans.Count(l => l.Status == "Disbursed"),
                TotalLoansPending = loans.Count(l => l.Status == "Pending"),
                TotalAmountApplied = loans.Sum(l => l.LoanAmount),
                TotalAmountDisbursed = loans.Where(l => l.Status == "Disbursed").Sum(l => l.LoanAmount),
                TotalAmountPending = loans.Where(l => l.Status == "Pending").Sum(l => l.LoanAmount),
                GeneratedAt = DateTimeHelper.Now
            };
        }

        public async Task<List<BranchActivityDto>> GetBranchActivityReportAsync()
        {
            var branches = await _context.Branches
                .Include(b => b.Bank)
                .Where(b => b.Bank.BankName == "FinEdge Bank")
                .ToListAsync();

            var result = new List<BranchActivityDto>();

            foreach (var branch in branches)
            {
                var accounts = await _context.Accounts
                    .Where(a => a.BranchId == branch.BranchId)
                    .ToListAsync();

                var accountIds = accounts.Select(a => a.AccountId).ToList();

                var transactionCount = await _context.Transactions
                    .Where(t => accountIds.Contains(t.FromAccountId) || (t.ToAccountId.HasValue && accountIds.Contains(t.ToAccountId.Value)))
                    .CountAsync();

                var transactionVolume = await _context.Transactions
                    .Where(t => accountIds.Contains(t.FromAccountId) || (t.ToAccountId.HasValue && accountIds.Contains(t.ToAccountId.Value)))
                    .SumAsync(t => t.Amount);

                var loanApplications = await _context.Loans
                    .Where(l => accountIds.Contains(l.AccountId))
                    .CountAsync();

                result.Add(new BranchActivityDto
                {
                    BranchId = branch.BranchId,
                    BranchRefId = branch.BranchRefId,
                    BranchName = branch.BranchName,
                    IFSCCode = branch.IFSCCode,
                    City = branch.City,
                    TotalAccountsOpened = accounts.Count,
                    ActiveAccounts = accounts.Count(a => a.IsActive),
                    TotalTransactions = transactionCount,
                    TotalTransactionVolume = transactionVolume,
                    TotalLoanApplications = loanApplications
                });
            }

            return result;
        }

        public async Task<FinancialPerformanceReportDto> GetFinancialPerformanceReportDataAsync(string requestedByEmployeeName)
        {
            var accounts = await _context.Accounts.ToListAsync();
            var transactions = await _context.Transactions.Where(t => t.Status == "Completed").ToListAsync();
            var loans = await _context.Loans.ToListAsync();

            var totalAccounts = accounts.Count;
            var activeAccounts = accounts.Count(a => a.IsActive);
            var inactiveAccounts = totalAccounts - activeAccounts;
            var totalDepositBalance = accounts.Where(a => a.IsActive).Sum(a => a.Balance);

            var totalDepositsVolume = transactions.Where(t => t.TransactionType == "Deposit" || t.TransactionType == "InitialDeposit").Sum(t => t.Amount);
            var totalWithdrawalsVolume = transactions.Where(t => t.TransactionType == "Withdrawal").Sum(t => t.Amount);
            var totalTransfersVolume = transactions.Where(t => t.TransactionType == "SelfTransfer" || t.TransactionType == "BeneficiaryTransfer" || t.TransactionType == "BankTransfer").Sum(t => t.Amount);
            var totalTransactionCount = transactions.Count;
            var totalTransactionVolume = transactions.Sum(t => t.Amount);

            var totalLoansApplied = loans.Count;
            var totalLoansApproved = loans.Count(l => l.Status == "Approved" || l.Status == "Disbursed");
            var totalLoansDisbursed = loans.Count(l => l.Status == "Disbursed");
            var totalAmountDisbursed = loans.Where(l => l.Status == "Disbursed").Sum(l => l.LoanAmount);
            var totalAmountPending = loans.Where(l => l.Status == "Pending").Sum(l => l.LoanAmount);

            return new FinancialPerformanceReportDto
            {
                RequestedBy = requestedByEmployeeName,
                GeneratedAt = DateTimeHelper.Now,
                
                TotalAccounts = totalAccounts,
                ActiveAccounts = activeAccounts,
                InactiveAccounts = inactiveAccounts,
                TotalDepositBalance = totalDepositBalance,

                TotalDepositsVolume = totalDepositsVolume,
                TotalWithdrawalsVolume = totalWithdrawalsVolume,
                TotalTransfersVolume = totalTransfersVolume,
                TotalTransactionCount = totalTransactionCount,
                TotalTransactionVolume = totalTransactionVolume,

                TotalLoansApplied = totalLoansApplied,
                TotalLoansApproved = totalLoansApproved,
                TotalLoansDisbursed = totalLoansDisbursed,
                TotalAmountDisbursed = totalAmountDisbursed,
                TotalAmountPending = totalAmountPending
            };
        }
    }
}
