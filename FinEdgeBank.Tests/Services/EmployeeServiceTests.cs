using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Implementations;
using FinEdgeBank.Services.Interfaces;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Moq;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace FinEdgeBank.Tests.Services
{
    public class EmployeeServiceTests
    {
        private readonly Mock<IMapper> _mockMapper;
        private readonly Mock<IAuditService> _mockAuditService;

        public EmployeeServiceTests()
        {
            _mockMapper = new Mock<IMapper>();
            _mockAuditService = new Mock<IAuditService>();
            _mockAuditService.Setup(a => a.LogActionAsync(It.IsAny<int>(), It.IsAny<string>(), It.IsAny<string>(), It.IsAny<string>()))
                .Returns(Task.CompletedTask);
        }

        private async Task<AppDbContext> GetDbContext()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
                .ConfigureWarnings(warnings => warnings.Ignore(Microsoft.EntityFrameworkCore.Diagnostics.InMemoryEventId.TransactionIgnoredWarning))
                .Options;

            var context = new AppDbContext(options);

            var role = new Role { RoleId = 1, RoleName = "Customer" };
            context.Roles.Add(role);

            var user = new User
            {
                UserId = 1, Email = "cust@test.com", FirstName = "Test", LastName = "Customer",
                Gender = "Male", PasswordHash = "hash", PhoneNumber = "123", RoleId = 1, Role = role
            };
            context.Users.Add(user);

            var bank = new Bank { BankId = 1, BankName = "FinEdge Bank" };
            context.Banks.Add(bank);
            var branch = new Branch { BranchId = 1, BankId = 1, BranchName = "Main", IFSCCode = "FEB001", Address = "Addr" };
            context.Branches.Add(branch);

            var loanType = new LoanType { LoanTypeId = 1, LoanName = "Personal Loan", InterestRate = 12, MaxTenureMonths = 60 };
            context.LoanTypes.Add(loanType);

            await context.SaveChangesAsync();
            return context;
        }

        // ────── Account Approval Tests ──────

        [Fact]
        public async Task ApproveAccountAsync_PendingAccount_ActivatesAccount()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account
            {
                AccountId = 10, UserId = 1, AccountNumber = "FEB001", AccountType = "Savings",
                IsActive = false, BranchId = 1, Balance = 500
            });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);

            var result = await service.ApproveAccountAsync(10, empUserId: 99);

            result.Should().Contain("approved successfully");
            var account = await context.Accounts.FindAsync(10);
            account!.IsActive.Should().BeTrue();
            _mockAuditService.Verify(a => a.LogActionAsync(99, "Approve", "Account", It.IsAny<string>()), Times.Once);
        }

        [Fact]
        public async Task ApproveAccountAsync_AlreadyActive_ThrowsException()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account
            {
                AccountId = 10, UserId = 1, AccountNumber = "FEB001", AccountType = "Savings",
                IsActive = true, BranchId = 1
            });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);

            Func<Task> act = async () => await service.ApproveAccountAsync(10, 99);

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("Account is already active.");
        }

        [Fact]
        public async Task RejectAccountAsync_PendingAccount_RemovesAccount()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account
            {
                AccountId = 10, UserId = 1, AccountNumber = "FEB002", AccountType = "Savings",
                IsActive = false, BranchId = 1
            });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);

            var result = await service.RejectAccountAsync(10, 99);

            result.Should().Contain("rejected and removed");
            var account = await context.Accounts.FindAsync(10);
            account.Should().BeNull(); // Account is deleted
        }

        // ────── Account Closure Tests ──────

        [Fact]
        public async Task ProcessAccountClosureAsync_ZeroBalance_ClosesAccount()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account
            {
                AccountId = 10, UserId = 1, AccountNumber = "FEB003", AccountType = "Savings",
                IsActive = true, IsCloseRequested = true, Balance = 0, BlockedBalance = 0, BranchId = 1
            });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);

            var result = await service.ProcessAccountClosureAsync(10, 99);

            result.Should().Contain("closed successfully");
            var account = await context.Accounts.FindAsync(10);
            account!.IsActive.Should().BeFalse();
            account.IsCloseRequested.Should().BeFalse();
        }

        [Fact]
        public async Task ProcessAccountClosureAsync_HasBalance_ThrowsException()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account
            {
                AccountId = 10, UserId = 1, AccountNumber = "FEB004", AccountType = "Savings",
                IsActive = true, IsCloseRequested = true, Balance = 500, BranchId = 1
            });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);

            Func<Task> act = async () => await service.ProcessAccountClosureAsync(10, 99);

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("*still has balance*");
        }

        // ────── Loan Approval Tests ──────

        [Fact]
        public async Task ApproveLoanAsync_ValidLoan_ApprovesSuccessfully()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account { AccountId = 10, UserId = 1, AccountNumber = "A1", AccountType = "Savings", IsActive = true, BranchId = 1 });
            context.Loans.Add(new Loan { LoanId = 1, UserId = 1, AccountId = 10, LoanTypeId = 1, LoanAmount = 50000, TenureMonths = 12, InterestRate = 12, Status = "Pending" });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);
            var dto = new LoanApprovalDto { LoanId = 1, IsApproved = true, Remarks = "Good profile" };

            var result = await service.ApproveLoanAsync(99, dto);

            result.Should().Contain("approved successfully");
            var loan = await context.Loans.FindAsync(1);
            loan!.Status.Should().Be("Approved");
            loan.ApprovedDate.Should().NotBeNull();
        }

        [Fact]
        public async Task ApproveLoanAsync_RejectLoan_SetsRejectedStatus()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account { AccountId = 10, UserId = 1, AccountNumber = "A1", AccountType = "Savings", IsActive = true, BranchId = 1 });
            context.Loans.Add(new Loan { LoanId = 1, UserId = 1, AccountId = 10, LoanTypeId = 1, LoanAmount = 50000, TenureMonths = 12, InterestRate = 12, Status = "Pending" });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);
            var dto = new LoanApprovalDto { LoanId = 1, IsApproved = false, Remarks = "Poor credit history" };

            var result = await service.ApproveLoanAsync(99, dto);

            result.Should().Contain("rejected");
            var loan = await context.Loans.FindAsync(1);
            loan!.Status.Should().Be("Rejected");
            loan.RejectionReason.Should().Be("Poor credit history");
        }

        [Fact]
        public async Task ApproveLoanAsync_AlreadyProcessed_ThrowsException()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account { AccountId = 10, UserId = 1, AccountNumber = "A1", AccountType = "Savings", IsActive = true, BranchId = 1 });
            context.Loans.Add(new Loan { LoanId = 1, UserId = 1, AccountId = 10, LoanTypeId = 1, LoanAmount = 50000, TenureMonths = 12, InterestRate = 12, Status = "Approved" });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);
            var dto = new LoanApprovalDto { LoanId = 1, IsApproved = true };

            Func<Task> act = async () => await service.ApproveLoanAsync(99, dto);

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("*cannot be processed*");
        }

        // ────── Loan Disbursement Tests ──────

        [Fact]
        public async Task DisburseLoanAsync_ApprovedLoan_CreditsAccountAndGeneratesEMIs()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account { AccountId = 10, UserId = 1, AccountNumber = "A1", AccountType = "Savings", IsActive = true, BranchId = 1, Balance = 0, AvailableBalance = 0 });
            context.Loans.Add(new Loan { LoanId = 1, UserId = 1, AccountId = 10, LoanTypeId = 1, LoanAmount = 12000, TenureMonths = 12, InterestRate = 12, Status = "Approved" });
            await context.SaveChangesAsync();

            _mockMapper.Setup(m => m.Map<LoanResponseDto>(It.IsAny<Loan>()))
                .Returns(new LoanResponseDto { LoanId = 1, Status = "Disbursed" });

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);

            var result = await service.DisburseLoanAsync(99, 1);

            result.Should().NotBeNull();
            
            var account = await context.Accounts.FindAsync(10);
            account!.Balance.Should().Be(12000); // Loan amount credited
            account.AvailableBalance.Should().Be(12000);

            var loan = await context.Loans.FindAsync(1);
            loan!.Status.Should().Be("Disbursed");
            loan.DisbursedDate.Should().NotBeNull();

            var repayments = await context.LoanRepayments.Where(r => r.LoanId == 1).ToListAsync();
            repayments.Should().HaveCount(12); // 12 months tenure = 12 EMIs
            repayments.All(r => !r.IsPaid).Should().BeTrue();

            var transaction = await context.Transactions.FirstOrDefaultAsync(t => t.TransactionType == "LoanDisbursement");
            transaction.Should().NotBeNull();
            transaction!.Amount.Should().Be(12000);
        }

        [Fact]
        public async Task DisburseLoanAsync_NotApproved_ThrowsException()
        {
            using var context = await GetDbContext();
            context.Accounts.Add(new Account { AccountId = 10, UserId = 1, AccountNumber = "A1", AccountType = "Savings", IsActive = true, BranchId = 1 });
            context.Loans.Add(new Loan { LoanId = 1, UserId = 1, AccountId = 10, LoanTypeId = 1, LoanAmount = 12000, TenureMonths = 12, InterestRate = 12, Status = "Pending" });
            await context.SaveChangesAsync();

            var service = new EmployeeService(context, _mockMapper.Object, _mockAuditService.Object, NullLogger<EmployeeService>.Instance, new Mock<INotificationService>().Object);

            Func<Task> act = async () => await service.DisburseLoanAsync(99, 1);

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("*Only approved loans can be disbursed*");
        }
    }
}
