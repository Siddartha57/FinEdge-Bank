using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.DTOs.User;
using FinEdgeBank.Helpers;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class AdminService : IAdminService
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;
        private readonly IAuditService _auditService;
        private readonly ILogger<AdminService> _logger;

        public AdminService(AppDbContext context, IMapper mapper, IAuditService auditService, ILogger<AdminService> logger)
        {
            _context = context;
            _mapper = mapper;
            _auditService = auditService;
            _logger = logger;
        }

        // ───────────────────── EMPLOYEE MANAGEMENT ─────────────────────

        public async Task<UserProfileDto> CreateEmployeeAsync(CreateEmployeeDto dto)
        {
            var existingUser = await _context.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);
            if (existingUser != null)
                throw new InvalidOperationException("A user with this email already exists.");

            var employeeRole = await _context.Roles.FirstOrDefaultAsync(r => r.RoleName == "Employee");
            if (employeeRole == null)
                throw new InvalidOperationException("Employee role not found in the system.");

            var user = _mapper.Map<User>(dto);
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.Password);
            user.RoleId = employeeRole.RoleId;
            user.IsActive = true;
            user.CreatedAt = DateTimeHelper.Now;

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            // Generate realistic customer reference ID
            user.CustomerRefId = ReferenceIdGenerator.Generate("CUS", user.UserId);
            await _context.SaveChangesAsync();

            // Reload with role for mapping
            var createdUser = await _context.Users
                .Include(u => u.Role)
                .FirstAsync(u => u.UserId == user.UserId);

            await _auditService.LogActionAsync(user.UserId, "Create", "Employee",
                $"Employee '{dto.FirstName} {dto.LastName}' created with email {dto.Email}");

            _logger.LogInformation("Employee created: {Email}, UserId {UserId}", dto.Email, user.UserId);

            return _mapper.Map<UserProfileDto>(createdUser);
        }

        public async Task<List<UserListDto>> GetAllEmployeesAsync(UserFilterDto filter)
        {
            var query = _context.Users
                .Include(u => u.Role)
                .Where(u => u.Role.RoleName == "Employee")
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(u => u.FirstName.Contains(filter.SearchTerm) || u.LastName.Contains(filter.SearchTerm) || u.Email.Contains(filter.SearchTerm));

            if (filter.IsActive.HasValue)
                query = query.Where(u => u.IsActive == filter.IsActive.Value);

            query = filter.SortBy?.ToLower() switch
            {
                "name" => filter.SortDescending ? query.OrderByDescending(u => u.FirstName) : query.OrderBy(u => u.FirstName),
                "email" => filter.SortDescending ? query.OrderByDescending(u => u.Email) : query.OrderBy(u => u.Email),
                _ => filter.SortDescending ? query.OrderByDescending(u => u.CreatedAt) : query.OrderBy(u => u.CreatedAt)
            };

            var employees = await query.ToListAsync();
            return _mapper.Map<List<UserListDto>>(employees);
        }

        public async Task<string> ToggleEmployeeStatusAsync(int userId)
        {
            var employee = await _context.Users
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.UserId == userId && u.Role.RoleName == "Employee");

            if (employee == null)
                throw new KeyNotFoundException("Employee not found.");

            employee.IsActive = !employee.IsActive;
            employee.UpdatedAt = DateTimeHelper.Now;
            await _context.SaveChangesAsync();

            var status = employee.IsActive ? "activated" : "deactivated";

            await _auditService.LogActionAsync(userId, "ToggleStatus", "Employee",
                $"Employee '{employee.FirstName} {employee.LastName}' {status}");

            _logger.LogInformation("Employee {UserId} {Status}", userId, status);

            return $"Employee {status} successfully.";
        }

        // ───────────────────── CUSTOMER MANAGEMENT ─────────────────────

        public async Task<List<UserListDto>> GetAllCustomersAsync(UserFilterDto filter)
        {
            var query = _context.Users
                .Include(u => u.Role)
                .Where(u => u.Role.RoleName == "Customer")
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(u => u.FirstName.Contains(filter.SearchTerm) || u.LastName.Contains(filter.SearchTerm) || u.Email.Contains(filter.SearchTerm));

            if (filter.IsActive.HasValue)
                query = query.Where(u => u.IsActive == filter.IsActive.Value);

            query = filter.SortBy?.ToLower() switch
            {
                "name" => filter.SortDescending ? query.OrderByDescending(u => u.FirstName) : query.OrderBy(u => u.FirstName),
                "email" => filter.SortDescending ? query.OrderByDescending(u => u.Email) : query.OrderBy(u => u.Email),
                _ => filter.SortDescending ? query.OrderByDescending(u => u.CreatedAt) : query.OrderBy(u => u.CreatedAt)
            };

            var customers = await query.ToListAsync();
            return _mapper.Map<List<UserListDto>>(customers);
        }

        public async Task<UserProfileDto> GetCustomerByIdAsync(int userId)
        {
            var customer = await _context.Users
                .Include(u => u.Role)
                .Include(u => u.CustomerDetail)
                .FirstOrDefaultAsync(u => u.UserId == userId && u.Role.RoleName == "Customer");

            if (customer == null)
                throw new KeyNotFoundException("Customer not found.");

            return _mapper.Map<UserProfileDto>(customer);
        }

        public async Task<CustomerComprehensiveDto> GetComprehensiveCustomerDetailsAsync(int customerId, TransactionFilterDto filter)
        {
            var customer = await _context.Users
                .Include(u => u.Role)
                .Include(u => u.CustomerDetail)
                .Include(u => u.Accounts)
                    .ThenInclude(a => a.Branch)
                .Include(u => u.Loans)
                    .ThenInclude(l => l.LoanType)
                .Include(u => u.Beneficiaries)
                .FirstOrDefaultAsync(u => u.UserId == customerId && u.Role.RoleName == "Customer");

            if (customer == null)
                throw new KeyNotFoundException("Customer not found.");

            var comprehensiveDto = _mapper.Map<CustomerComprehensiveDto>(customer);

            var accountIds = customer.Accounts.Select(a => a.AccountId).ToList();

            var transactionsQuery = _context.Transactions
                .Include(t => t.FromAccount)
                .Include(t => t.ToAccount)
                .Include(t => t.Beneficiary)
                .Where(t => accountIds.Contains(t.FromAccountId) || 
                            (t.ToAccountId != null && accountIds.Contains(t.ToAccountId.Value)))
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                transactionsQuery = transactionsQuery.Where(t => t.ReferenceToken != null && t.ReferenceToken.Contains(filter.SearchTerm));

            if (!string.IsNullOrEmpty(filter.TransactionType))
                transactionsQuery = transactionsQuery.Where(t => t.TransactionType.ToLower() == filter.TransactionType.ToLower());

            if (filter.FromDate.HasValue)
                transactionsQuery = transactionsQuery.Where(t => t.TransactionDate >= filter.FromDate.Value);

            if (filter.ToDate.HasValue)
                transactionsQuery = transactionsQuery.Where(t => t.TransactionDate <= filter.ToDate.Value);

            transactionsQuery = filter.SortBy?.ToLower() switch
            {
                "amount" => filter.SortDescending ? transactionsQuery.OrderByDescending(t => t.Amount) : transactionsQuery.OrderBy(t => t.Amount),
                "date" => filter.SortDescending ? transactionsQuery.OrderByDescending(t => t.TransactionDate) : transactionsQuery.OrderBy(t => t.TransactionDate),
                _ => filter.SortDescending ? transactionsQuery.OrderByDescending(t => t.TransactionDate) : transactionsQuery.OrderBy(t => t.TransactionDate)
            };

            var transactionsList = await transactionsQuery.ToListAsync();
            var transactionDtos = _mapper.Map<List<TransactionResponseDto>>(transactionsList);

            comprehensiveDto.Transactions = PaginationHelper.Paginate(transactionDtos, filter.Page, filter.PageSize);

            foreach (var loanDto in comprehensiveDto.Loans)
            {
                var rawLoan = customer.Loans.FirstOrDefault(l => l.LoanId == loanDto.LoanId);
                if (rawLoan != null)
                {
                    decimal monthlyInterestRate = rawLoan.InterestRate / 12 / 100;
                    int tenure = rawLoan.TenureMonths;
                    if (monthlyInterestRate > 0)
                    {
                        double factor = Math.Pow((double)(1 + monthlyInterestRate), tenure);
                        loanDto.EMI = Math.Round(rawLoan.LoanAmount * monthlyInterestRate * (decimal)factor / ((decimal)factor - 1), 2);
                    }
                    else
                    {
                        loanDto.EMI = Math.Round(rawLoan.LoanAmount / tenure, 2);
                    }
                }
            }

            return comprehensiveDto;
        }

        public async Task<CustomerComprehensiveDto> SearchCustomerOverviewAsync(string searchTerm, TransactionFilterDto filter)
        {
            if (string.IsNullOrWhiteSpace(searchTerm))
                throw new InvalidOperationException("Search term cannot be empty.");

            searchTerm = searchTerm.Trim();

            var customerId = await _context.Users
                .Where(u => u.Role.RoleName == "Customer")
                .Where(u => 
                    u.CustomerRefId == searchTerm || 
                    u.Email == searchTerm || 
                    u.PhoneNumber == searchTerm || 
                    (u.CustomerDetail != null && (u.CustomerDetail.AadhaarNumber == searchTerm || u.CustomerDetail.PANNumber == searchTerm)) ||
                    u.Accounts.Any(a => a.AccountNumber == searchTerm)
                )
                .Select(u => u.UserId)
                .FirstOrDefaultAsync();

            if (customerId == 0)
                throw new KeyNotFoundException($"No customer found matching '{searchTerm}'.");

            return await GetComprehensiveCustomerDetailsAsync(customerId, filter);
        }

        public async Task<string> ToggleCustomerStatusAsync(int userId)
        {
            var customer = await _context.Users
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.UserId == userId && u.Role.RoleName == "Customer");

            if (customer == null)
                throw new KeyNotFoundException("Customer not found.");

            customer.IsActive = !customer.IsActive;
            customer.UpdatedAt = DateTimeHelper.Now;
            await _context.SaveChangesAsync();

            var status = customer.IsActive ? "activated" : "deactivated";

            await _auditService.LogActionAsync(userId, "ToggleStatus", "Customer",
                $"Customer '{customer.FirstName} {customer.LastName}' {status}");

            _logger.LogInformation("Customer {UserId} {Status}", userId, status);

            return $"Customer {status} successfully.";
        }

        // ───────────────────── ADMIN DASHBOARD (Read-only) ─────────────────────

        public async Task<List<AccountResponseDto>> GetAllAccountsAsync(AccountFilterDto filter)
        {
            var query = _context.Accounts
                .Include(a => a.Branch)
                .Include(a => a.User)
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(a => a.AccountNumber.Contains(filter.SearchTerm) || a.User.FirstName.Contains(filter.SearchTerm) || a.User.LastName.Contains(filter.SearchTerm));

            if (!string.IsNullOrEmpty(filter.AccountType))
                query = query.Where(a => a.AccountType.ToLower() == filter.AccountType.ToLower());

            if (filter.IsActive.HasValue)
                query = query.Where(a => a.IsActive == filter.IsActive.Value);

            if (filter.MinBalance.HasValue)
                query = query.Where(a => a.Balance >= filter.MinBalance.Value);

            if (filter.MaxBalance.HasValue)
                query = query.Where(a => a.Balance <= filter.MaxBalance.Value);

            query = filter.SortBy?.ToLower() switch
            {
                "balance" => filter.SortDescending ? query.OrderByDescending(a => a.Balance) : query.OrderBy(a => a.Balance),
                "accountnumber" => filter.SortDescending ? query.OrderByDescending(a => a.AccountNumber) : query.OrderBy(a => a.AccountNumber),
                _ => filter.SortDescending ? query.OrderByDescending(a => a.CreatedAt) : query.OrderBy(a => a.CreatedAt)
            };

            var accounts = await query.ToListAsync();
            return _mapper.Map<List<AccountResponseDto>>(accounts);
        }

        public async Task<List<TransactionResponseDto>> GetAllTransactionsAsync(TransactionFilterDto filter)
        {
            var query = _context.Transactions
                .Include(t => t.FromAccount)
                .Include(t => t.ToAccount)
                .Include(t => t.Beneficiary)
                .AsQueryable();

            if (!string.IsNullOrEmpty(filter.SearchTerm))
                query = query.Where(t => t.ReferenceToken != null && t.ReferenceToken.Contains(filter.SearchTerm));

            if (!string.IsNullOrEmpty(filter.TransactionType))
                query = query.Where(t => t.TransactionType.ToLower() == filter.TransactionType.ToLower());

            if (filter.AccountId.HasValue)
                query = query.Where(t => t.FromAccountId == filter.AccountId || t.ToAccountId == filter.AccountId);

            if (filter.FromDate.HasValue)
                query = query.Where(t => t.TransactionDate >= filter.FromDate.Value);

            if (filter.ToDate.HasValue)
                query = query.Where(t => t.TransactionDate <= filter.ToDate.Value);

            query = filter.SortBy?.ToLower() switch
            {
                "amount" => filter.SortDescending ? query.OrderByDescending(t => t.Amount) : query.OrderBy(t => t.Amount),
                "date" => filter.SortDescending ? query.OrderByDescending(t => t.TransactionDate) : query.OrderBy(t => t.TransactionDate),
                _ => filter.SortDescending ? query.OrderByDescending(t => t.TransactionDate) : query.OrderBy(t => t.TransactionDate)
            };

            var transactions = await query.ToListAsync();
            return _mapper.Map<List<TransactionResponseDto>>(transactions);
        }

        public async Task<List<LoanResponseDto>> GetAllLoansAsync(LoanFilterDto filter)
        {
            var query = _context.Loans
                .Include(l => l.LoanType)
                .Include(l => l.Account)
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
    }
}
