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
    public class LoanServiceTests
    {
        private readonly Mock<IMapper> _mockMapper;

        public LoanServiceTests()
        {
            _mockMapper = new Mock<IMapper>();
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
                UserId = 1, Email = "cust@test.com", FirstName = "Test", LastName = "User",
                Gender = "Male", PasswordHash = BCrypt.Net.BCrypt.HashPassword("TestPass@123"), PhoneNumber = "123", RoleId = 1, Role = role
            };
            context.Users.Add(user);
            var bank = new Bank { BankId = 1, BankName = "FinEdge Bank" };
            context.Banks.Add(bank);
            var branch = new Branch { BranchId = 1, BankId = 1, BranchName = "Main", IFSCCode = "FEB001", Address = "Addr" };
            context.Branches.Add(branch);
            context.Accounts.Add(new Account
            {
                AccountId = 1, UserId = 1, AccountNumber = "FEB001", AccountType = "Savings",
                IsActive = true, BranchId = 1, Balance = 50000, AvailableBalance = 50000
            });
            context.LoanTypes.Add(new LoanType
            {
                LoanTypeId = 1, LoanName = "Personal Loan", InterestRate = 12,
                MaxTenureMonths = 60, MinLoanAmount = 10000, MaxLoanAmount = 500000
            });

            await context.SaveChangesAsync();
            return context;
        }

        [Fact]
        public async Task ApplyForLoanAsync_ValidRequest_CreatesLoan()
        {
            using var context = await GetDbContext();

            _mockMapper.Setup(m => m.Map<Loan>(It.IsAny<LoanApplyDto>()))
                .Returns(new Loan { LoanAmount = 50000, TenureMonths = 12, AccountId = 1, LoanTypeId = 1 });
            _mockMapper.Setup(m => m.Map<LoanResponseDto>(It.IsAny<Loan>()))
                .Returns(new LoanResponseDto { LoanId = 1, Status = "Pending" });

            var service = new LoanService(context, _mockMapper.Object, NullLogger<LoanService>.Instance, new Mock<INotificationService>().Object);
            var dto = new LoanApplyDto { AccountId = 1, LoanTypeId = 1, LoanAmount = 50000, TenureMonths = 12 };

            var result = await service.ApplyForLoanAsync(1, dto);

            result.Should().NotBeNull();
            result.Status.Should().Be("Pending");

            var loan = await context.Loans.FirstOrDefaultAsync();
            loan.Should().NotBeNull();
            loan!.Status.Should().Be("Pending");
        }

        [Fact]
        public async Task ApplyForLoanAsync_InactiveAccount_ThrowsException()
        {
            using var context = await GetDbContext();
            var account = await context.Accounts.FindAsync(1);
            account!.IsActive = false;
            await context.SaveChangesAsync();

            var service = new LoanService(context, _mockMapper.Object, NullLogger<LoanService>.Instance, new Mock<INotificationService>().Object);
            var dto = new LoanApplyDto { AccountId = 1, LoanTypeId = 1, LoanAmount = 50000, TenureMonths = 12 };

            Func<Task> act = async () => await service.ApplyForLoanAsync(1, dto);

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("Account is not active.");
        }

        [Fact]
        public async Task ApplyForLoanAsync_ExceedsMaxTenure_ThrowsException()
        {
            using var context = await GetDbContext();
            var service = new LoanService(context, _mockMapper.Object, NullLogger<LoanService>.Instance, new Mock<INotificationService>().Object);
            var dto = new LoanApplyDto { AccountId = 1, LoanTypeId = 1, LoanAmount = 50000, TenureMonths = 120 }; // Max is 60

            Func<Task> act = async () => await service.ApplyForLoanAsync(1, dto);

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("*Tenure cannot exceed*");
        }

        [Fact]
        public async Task ApplyForLoanAsync_BelowMinAmount_ThrowsException()
        {
            using var context = await GetDbContext();
            _mockMapper.Setup(m => m.Map<Loan>(It.IsAny<LoanApplyDto>()))
                .Returns(new Loan { LoanAmount = 5000, TenureMonths = 12, AccountId = 1 });
            
            var service = new LoanService(context, _mockMapper.Object, NullLogger<LoanService>.Instance, new Mock<INotificationService>().Object);
            var dto = new LoanApplyDto { AccountId = 1, LoanTypeId = 1, LoanAmount = 5000, TenureMonths = 12 }; // Min is 10000

            Func<Task> act = async () => await service.ApplyForLoanAsync(1, dto);

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("*Minimum loan amount*");
        }

        [Fact]
        public async Task PayEmiAsync_ValidPayment_DeductsBalanceAndMarksAsPaid()
        {
            using var context = await GetDbContext();

            // Seed a disbursed loan with 2 EMIs
            context.Loans.Add(new Loan
            {
                LoanId = 1, UserId = 1, AccountId = 1, LoanTypeId = 1,
                LoanAmount = 20000, TenureMonths = 2, InterestRate = 12, Status = "Disbursed"
            });
            context.LoanRepayments.Add(new LoanRepayment { LoanRepaymentId = 1, LoanId = 1, EMI_Number = 1, AmountPaid = 10000, IsPaid = false, PaymentDate = DateTime.Now.AddMonths(1) });
            context.LoanRepayments.Add(new LoanRepayment { LoanRepaymentId = 2, LoanId = 1, EMI_Number = 2, AmountPaid = 10000, IsPaid = false, PaymentDate = DateTime.Now.AddMonths(2) });
            await context.SaveChangesAsync();

            _mockMapper.Setup(m => m.Map<LoanRepaymentDto>(It.IsAny<LoanRepayment>()))
                .Returns(new LoanRepaymentDto { EMI_Number = 1, IsPaid = true });

            var service = new LoanService(context, _mockMapper.Object, NullLogger<LoanService>.Instance, new Mock<INotificationService>().Object);

            var result = await service.PayEmiAsync(1, 1, 1, "TestPass@123");

            result.Should().NotBeNull();
            result.IsPaid.Should().BeTrue();

            var account = await context.Accounts.FindAsync(1);
            account!.Balance.Should().Be(40000); // 50000 - 10000
            account.AvailableBalance.Should().Be(40000);

            var repayment = await context.LoanRepayments.FindAsync(1);
            repayment!.IsPaid.Should().BeTrue();
        }

        [Fact]
        public async Task PayEmiAsync_OutOfOrder_ThrowsException()
        {
            using var context = await GetDbContext();

            context.Loans.Add(new Loan
            {
                LoanId = 1, UserId = 1, AccountId = 1, LoanTypeId = 1,
                LoanAmount = 20000, TenureMonths = 2, InterestRate = 12, Status = "Disbursed"
            });
            context.LoanRepayments.Add(new LoanRepayment { LoanRepaymentId = 1, LoanId = 1, EMI_Number = 1, AmountPaid = 10000, IsPaid = false, PaymentDate = DateTime.Now.AddMonths(1) });
            context.LoanRepayments.Add(new LoanRepayment { LoanRepaymentId = 2, LoanId = 1, EMI_Number = 2, AmountPaid = 10000, IsPaid = false, PaymentDate = DateTime.Now.AddMonths(2) });
            await context.SaveChangesAsync();

            var service = new LoanService(context, _mockMapper.Object, NullLogger<LoanService>.Instance, new Mock<INotificationService>().Object);

            // Try paying EMI #2 before #1
            Func<Task> act = async () => await service.PayEmiAsync(1, 1, 2, "TestPass@123");

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("*EMI #1 is still unpaid*");
        }

        [Fact]
        public async Task PayEmiAsync_PendingLoan_ThrowsException()
        {
            using var context = await GetDbContext();

            context.Loans.Add(new Loan
            {
                LoanId = 1, UserId = 1, AccountId = 1, LoanTypeId = 1,
                LoanAmount = 20000, TenureMonths = 2, InterestRate = 12, Status = "Pending"
            });
            await context.SaveChangesAsync();

            var service = new LoanService(context, _mockMapper.Object, NullLogger<LoanService>.Instance, new Mock<INotificationService>().Object);

            Func<Task> act = async () => await service.PayEmiAsync(1, 1, 1, "TestPass@123");

            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("*still pending approval*");
        }

        [Fact]
        public async Task PayEmiAsync_AllEMIsPaid_ClosesLoan()
        {
            using var context = await GetDbContext();

            context.Loans.Add(new Loan
            {
                LoanId = 1, UserId = 1, AccountId = 1, LoanTypeId = 1,
                LoanAmount = 10000, TenureMonths = 1, InterestRate = 0, Status = "Disbursed"
            });
            context.LoanRepayments.Add(new LoanRepayment { LoanRepaymentId = 1, LoanId = 1, EMI_Number = 1, AmountPaid = 10000, IsPaid = false, PaymentDate = DateTime.Now.AddMonths(1) });
            await context.SaveChangesAsync();

            _mockMapper.Setup(m => m.Map<LoanRepaymentDto>(It.IsAny<LoanRepayment>()))
                .Returns(new LoanRepaymentDto { EMI_Number = 1, IsPaid = true });

            var service = new LoanService(context, _mockMapper.Object, NullLogger<LoanService>.Instance, new Mock<INotificationService>().Object);

            await service.PayEmiAsync(1, 1, 1, "TestPass@123");

            var loan = await context.Loans.FindAsync(1);
            loan!.Status.Should().Be("Closed"); // Auto-closed when all EMIs paid
        }
    }
}
