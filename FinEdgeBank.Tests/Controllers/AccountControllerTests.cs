using FinEdgeBank.Controllers;
using FinEdgeBank.DTOs.Account;
using FinEdgeBank.Services.Interfaces;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using System.Security.Claims;
using Xunit;

namespace FinEdgeBank.Tests.Controllers
{
    public class AccountControllerTests
    {
        private readonly Mock<IAccountService> _mockAccountService;
        private readonly AccountController _controller;
        private readonly int _testUserId = 1;

        public AccountControllerTests()
        {
            _mockAccountService = new Mock<IAccountService>();
            _controller = new AccountController(_mockAccountService.Object);

            // Setup User context
            var user = new ClaimsPrincipal(new ClaimsIdentity(new Claim[]
            {
                new Claim(ClaimTypes.NameIdentifier, _testUserId.ToString())
            }, "mock"));

            _controller.ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = user }
            };
        }

        [Fact]
        public async Task OpenAccount_ValidRequest_ReturnsCreatedResult()
        {
            // Arrange
            var requestDto = new OpenAccountDto { BranchId = 1, AccountType = "Savings", InitialDeposit = 500 };
            var responseDto = new AccountResponseDto { AccountId = 1, AccountNumber = "FEB12345", Balance = 500 };

            _mockAccountService.Setup(s => s.OpenAccountAsync(_testUserId, requestDto))
                .ReturnsAsync(responseDto);

            // Act
            var result = await _controller.OpenAccount(requestDto);

            // Assert
            var objectResult = result.Should().BeOfType<ObjectResult>().Subject;
            objectResult.StatusCode.Should().Be(201);
            objectResult.Value.Should().BeEquivalentTo(responseDto);
        }

        [Fact]
        public async Task OpenAccount_InvalidBranch_ReturnsNotFound()
        {
            // Arrange
            var requestDto = new OpenAccountDto { BranchId = 999, AccountType = "Savings", InitialDeposit = 500 };

            _mockAccountService.Setup(s => s.OpenAccountAsync(_testUserId, requestDto))
                .ThrowsAsync(new KeyNotFoundException("Branch not found."));

            // Act
            var result = await _controller.OpenAccount(requestDto);

            // Assert
            var notFoundResult = result.Should().BeOfType<NotFoundObjectResult>().Subject;
            notFoundResult.StatusCode.Should().Be(404);
        }

        [Fact]
        public async Task GetBalance_ValidAccount_ReturnsOkResult()
        {
            // Arrange
            var accountId = 1;
            var summaryDto = new AccountSummaryDto { AccountNumber = "FEB123", Balance = 1000 };

            _mockAccountService.Setup(s => s.GetAccountBalanceAsync(_testUserId, accountId))
                .ReturnsAsync(summaryDto);

            // Act
            var result = await _controller.GetBalance(accountId);

            // Assert
            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.Value.Should().BeEquivalentTo(summaryDto);
        }

        [Fact]
        public async Task RequestClosure_ValidAccount_ReturnsOkResult()
        {
            // Arrange
            var accountId = 1;
            var expectedMessage = "Account closure request submitted successfully.";
            var dto = new AccountClosureDto { Password = "Password123" };

            _mockAccountService.Setup(s => s.RequestAccountClosureAsync(_testUserId, accountId, dto.Password))
                .ReturnsAsync(expectedMessage);

            // Act
            var result = await _controller.RequestClosure(accountId, dto);

            // Assert
            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.StatusCode.Should().Be(200);
        }

        [Fact]
        public async Task RequestClosure_AccountWithBalance_ReturnsConflict()
        {
            // Arrange
            var accountId = 1;
            var dto = new AccountClosureDto { Password = "Password123" };

            _mockAccountService.Setup(s => s.RequestAccountClosureAsync(_testUserId, accountId, dto.Password))
                .ThrowsAsync(new InvalidOperationException("Please withdraw or transfer the remaining balance"));

            // Act
            var result = await _controller.RequestClosure(accountId, dto);

            // Assert
            var conflictResult = result.Should().BeOfType<ConflictObjectResult>().Subject;
            conflictResult.StatusCode.Should().Be(409);
        }
    }
}
