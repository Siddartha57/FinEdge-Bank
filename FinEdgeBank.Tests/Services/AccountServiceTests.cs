using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Account;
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
    public class AccountServiceTests
    {
        private readonly Mock<IMapper> _mockMapper;

        public AccountServiceTests()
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
            context.Users.Add(new User
            {
                UserId = 1, Email = "customer@test.com", FirstName = "Test", LastName = "Customer",
                Gender = "Male", PasswordHash = BCrypt.Net.BCrypt.HashPassword("TestPass@123"),
                PhoneNumber = "1234567890", RoleId = 1, Role = role
            });

            // Seed Bank and Branch
            var bank = new Bank { BankId = 1, BankName = "FinEdge Bank", BankCode = "FEB" };
            context.Banks.Add(bank);

            var otherBank = new Bank { BankId = 2, BankName = "Other Bank", BankCode = "OTH" };
            context.Banks.Add(otherBank);

            var branch = new Branch { BranchId = 1, BranchName = "Main Branch", BankId = 1, IFSCCode = "FEB001", Address = "123 St" };
            context.Branches.Add(branch);
            
            var otherBranch = new Branch { BranchId = 2, BranchName = "Other Branch", BankId = 2, IFSCCode = "OTH001", Address = "456 St" };
            context.Branches.Add(otherBranch);

            await context.SaveChangesAsync();

            return context;
        }

        [Fact]
        public async Task OpenAccountAsync_ValidRequest_CreatesAccount()
        {
            // Arrange
            using var context = await GetDbContext();
            var service = new AccountService(context, _mockMapper.Object, NullLogger<AccountService>.Instance, new Mock<INotificationService>().Object);
            
            var request = new OpenAccountDto { BranchId = 1, AccountType = "Savings", InitialDeposit = 1000 };
            var userId = 1;

            _mockMapper.Setup(m => m.Map<AccountResponseDto>(It.IsAny<Account>()))
                .Returns(new AccountResponseDto { AccountId = 1, AccountNumber = "FEB000000", Balance = 0, InitialDeposit = 1000 });

            // Act
            var result = await service.OpenAccountAsync(userId, request);

            // Assert
            result.Should().NotBeNull();
            result.Balance.Should().Be(0); // Balance starts at 0; deposit is credited on approval

            var dbAccount = await context.Accounts.FirstOrDefaultAsync(a => a.UserId == userId);
            dbAccount.Should().NotBeNull();
            dbAccount.Balance.Should().Be(0);
            dbAccount.AvailableBalance.Should().Be(0);
            dbAccount.InitialDeposit.Should().Be(1000); // Deposit amount stored for approval
            dbAccount.IsActive.Should().BeFalse(); // New accounts are pending approval
        }

        [Fact]
        public async Task OpenAccountAsync_InvalidBranch_ThrowsKeyNotFoundException()
        {
            // Arrange
            using var context = await GetDbContext();
            var service = new AccountService(context, _mockMapper.Object, NullLogger<AccountService>.Instance, new Mock<INotificationService>().Object);
            
            var request = new OpenAccountDto { BranchId = 999, AccountType = "Savings", InitialDeposit = 1000 };

            // Act
            Func<Task> act = async () => await service.OpenAccountAsync(1, request);

            // Assert
            await act.Should().ThrowAsync<KeyNotFoundException>()
                .WithMessage("Branch not found.");
        }

        [Fact]
        public async Task OpenAccountAsync_NonFinEdgeBankBranch_ThrowsInvalidOperationException()
        {
            // Arrange
            using var context = await GetDbContext();
            var service = new AccountService(context, _mockMapper.Object, NullLogger<AccountService>.Instance, new Mock<INotificationService>().Object);
            
            var request = new OpenAccountDto { BranchId = 2, AccountType = "Savings", InitialDeposit = 1000 };

            // Act
            Func<Task> act = async () => await service.OpenAccountAsync(1, request);

            // Assert
            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("Accounts can only be opened at FinEdge Bank branches.*");
        }

        [Fact]
        public async Task RequestAccountClosureAsync_ValidRequest_Success()
        {
            // Arrange
            using var context = await GetDbContext();
            
            var account = new Account 
            { 
                AccountId = 1, 
                UserId = 1, 
                IsActive = true, 
                Balance = 0, 
                AccountNumber = "TEST",
                AccountType = "Savings"
            };
            context.Accounts.Add(account);
            await context.SaveChangesAsync();

            var service = new AccountService(context, _mockMapper.Object, NullLogger<AccountService>.Instance, new Mock<INotificationService>().Object);

            // Act
            var result = await service.RequestAccountClosureAsync(1, 1, "TestPass@123");

            // Assert
            result.Should().Contain("Account closure request submitted successfully");
            var dbAccount = await context.Accounts.FindAsync(1);
            dbAccount.IsCloseRequested.Should().BeTrue();
            dbAccount.CloseRequestedDate.Should().NotBeNull();
        }

        [Fact]
        public async Task RequestAccountClosureAsync_AccountHasBalance_ThrowsException()
        {
            // Arrange
            using var context = await GetDbContext();
            
            var account = new Account 
            { 
                AccountId = 1, 
                UserId = 1, 
                IsActive = true, 
                Balance = 500, 
                AccountNumber = "TEST",
                AccountType = "Savings"
            };
            context.Accounts.Add(account);
            await context.SaveChangesAsync();

            var service = new AccountService(context, _mockMapper.Object, NullLogger<AccountService>.Instance, new Mock<INotificationService>().Object);

            // Act
            Func<Task> act = async () => await service.RequestAccountClosureAsync(1, 1, "TestPass@123");

            // Assert
            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("Please withdraw or transfer the remaining balance*");
        }
    }
}
