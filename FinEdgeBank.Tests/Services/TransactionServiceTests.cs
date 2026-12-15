using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Transaction;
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
    public class TransactionServiceTests
    {
        private readonly Mock<IMapper> _mockMapper;

        public TransactionServiceTests()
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

            // Seed Data
            var role = new Role { RoleId = 1, RoleName = "Customer" };
            var user = new User 
            { 
                UserId = 1, 
                Email = "test@example.com", 
                FirstName = "Test", 
                LastName = "User",
                Gender = "Male",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("TestPass@123"),
                PhoneNumber = "1234567890",
                RoleId = 1,
                Role = role
            };
            var bank = new Bank { BankId = 1, BankName = "Test Bank" };
            var branch = new Branch { BranchId = 1, BankId = 1, BranchName = "Test Branch", IFSCCode = "TEST001", Address = "123 Test St" };
            
            var account1 = new Account { AccountId = 1, UserId = 1, AccountNumber = "A1", Balance = 1000, AvailableBalance = 1000, IsActive = true, BranchId = 1, AccountType = "Savings" };
            var account2 = new Account { AccountId = 2, UserId = 1, AccountNumber = "A2", Balance = 500, AvailableBalance = 500, IsActive = true, BranchId = 1, AccountType = "Savings" };

            context.Roles.Add(role);
            context.Users.Add(user);
            context.Banks.Add(bank);
            context.Branches.Add(branch);
            context.Accounts.Add(account1);
            context.Accounts.Add(account2);

            await context.SaveChangesAsync();

            return context;
        }

        [Fact]
        public async Task InitiateWithdrawalAsync_ValidRequest_Success()
        {
            // Arrange
            using var context = await GetDbContext();
            
            _mockMapper.Setup(m => m.Map<WithdrawalReceiptDto>(It.IsAny<WithdrawalRequest>()))
                .Returns(new WithdrawalReceiptDto { Token = "TEST01", Amount = 500 });
                
            var service = new TransactionService(context, _mockMapper.Object, NullLogger<TransactionService>.Instance, new Mock<INotificationService>().Object);
            var request = new WithdrawalRequestDto { AccountId = 1, Amount = 500, Password = "TestPass@123" };

            // Act
            var result = await service.InitiateWithdrawalAsync(1, request);

            // Assert
            result.Should().NotBeNull();
            
            var account = await context.Accounts.FindAsync(1);
            account.AvailableBalance.Should().Be(500); // 1000 - 500
            account.BlockedBalance.Should().Be(500);
            
            var withdrawalReq = await context.WithdrawalRequests.FirstOrDefaultAsync(wr => wr.AccountId == 1);
            withdrawalReq.Should().NotBeNull();
            withdrawalReq.Status.Should().Be("Pending");
            withdrawalReq.Amount.Should().Be(500);
            withdrawalReq.Token.Should().NotBeNullOrEmpty();
        }

        [Fact]
        public async Task InitiateWithdrawalAsync_InsufficientFunds_ThrowsException()
        {
            // Arrange
            using var context = await GetDbContext();
            var service = new TransactionService(context, _mockMapper.Object, NullLogger<TransactionService>.Instance, new Mock<INotificationService>().Object);
            var request = new WithdrawalRequestDto { AccountId = 1, Amount = 1500, Password = "TestPass@123" }; // Balance is only 1000

            // Act
            Func<Task> act = async () => await service.InitiateWithdrawalAsync(1, request);

            // Assert
            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("Insufficient available balance*");
        }

        [Fact]
        public async Task SelfTransferAsync_ValidRequest_CalculatesBalancesSuccessfully()
        {
            // Arrange
            using var context = await GetDbContext();
            
            // Setup generic mapping for the returned DTO
            _mockMapper.Setup(m => m.Map<TransactionResponseDto>(It.IsAny<Transaction>()))
                .Returns(new TransactionResponseDto { TransactionId = 1, Amount = 200, Status = "Completed" });

            var service = new TransactionService(context, _mockMapper.Object, NullLogger<TransactionService>.Instance, new Mock<INotificationService>().Object);
            
            var request = new TransferDto 
            { 
                FromAccountId = 1, 
                ToAccountId = 2, 
                Amount = 200,
                Password = "TestPass@123"
            };

            // Act
            var result = await service.SelfTransferAsync(1, request);

            // Assert
            result.Should().NotBeNull();
            result.Status.Should().Be("Completed");

            var fromAccount = await context.Accounts.FindAsync(1);
            fromAccount.Balance.Should().Be(800); // 1000 - 200
            
            var toAccount = await context.Accounts.FindAsync(2);
            toAccount.Balance.Should().Be(700); // 500 + 200
            
            var transaction = await context.Transactions.FirstOrDefaultAsync();
            transaction.Should().NotBeNull();
            transaction.TransactionType.Should().Be("SelfTransfer");
            transaction.FromAccountId.Should().Be(1);
            transaction.ToAccountId.Should().Be(2);
        }

        [Fact]
        public async Task SelfTransferAsync_SameAccounts_ThrowsException()
        {
            // Arrange
            using var context = await GetDbContext();
            var service = new TransactionService(context, _mockMapper.Object, NullLogger<TransactionService>.Instance, new Mock<INotificationService>().Object);
            
            var request = new TransferDto 
            { 
                FromAccountId = 1, 
                ToAccountId = 1, 
                Amount = 200,
                Password = "TestPass@123"
            };

            // Act
            Func<Task> act = async () => await service.SelfTransferAsync(1, request);

            // Assert
            await act.Should().ThrowAsync<InvalidOperationException>()
                .WithMessage("Source and destination accounts cannot be the same.");
        }
    }
}
