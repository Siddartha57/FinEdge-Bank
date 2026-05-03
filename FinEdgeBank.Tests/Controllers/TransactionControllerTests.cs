using FinEdgeBank.Controllers;
using FinEdgeBank.DTOs.Common;
using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.Services.Interfaces;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using System.Security.Claims;
using Xunit;

namespace FinEdgeBank.Tests.Controllers
{
    public class TransactionControllerTests
    {
        private readonly Mock<ITransactionService> _mockTransactionService;
        private readonly TransactionController _controller;
        private readonly int _testUserId = 1;

        public TransactionControllerTests()
        {
            _mockTransactionService = new Mock<ITransactionService>();
            _controller = new TransactionController(_mockTransactionService.Object);

            var user = new ClaimsPrincipal(new ClaimsIdentity(new Claim[]
            {
                new Claim(ClaimTypes.NameIdentifier, _testUserId.ToString()),
                new Claim(ClaimTypes.Role, "Customer")
            }, "mock"));

            _controller.ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = user }
            };
        }

        [Fact]
        public async Task InitiateWithdrawal_ValidRequest_ReturnsCreated()
        {
            // Arrange
            var dto = new WithdrawalRequestDto { AccountId = 1, Amount = 500 };
            var receipt = new WithdrawalReceiptDto { Token = "ABCXYZ", Amount = 500 };

            _mockTransactionService.Setup(s => s.InitiateWithdrawalAsync(_testUserId, dto))
                .ReturnsAsync(receipt);

            // Act
            var result = await _controller.InitiateWithdrawal(dto);

            // Assert
            var objectResult = result.Should().BeOfType<ObjectResult>().Subject;
            objectResult.StatusCode.Should().Be(201);
            objectResult.Value.Should().BeEquivalentTo(receipt);
        }

        [Fact]
        public async Task InitiateWithdrawal_InsufficientFunds_ReturnsBadRequest()
        {
            // Arrange
            var dto = new WithdrawalRequestDto { AccountId = 1, Amount = 500000 };

            _mockTransactionService.Setup(s => s.InitiateWithdrawalAsync(_testUserId, dto))
                .ThrowsAsync(new InvalidOperationException("Insufficient funds"));

            // Act
            var result = await _controller.InitiateWithdrawal(dto);

            // Assert
            var badRequestResult = result.Should().BeOfType<BadRequestObjectResult>().Subject;
            badRequestResult.StatusCode.Should().Be(400);
        }

        [Fact]
        public async Task SelfTransfer_ValidTransfer_ReturnsOk()
        {
            // Arrange
            var dto = new TransferDto { FromAccountId = 1, ToAccountId = 2, Amount = 100 };
            var response = new TransactionResponseDto { TransactionId = 1, Status = "Completed" };

            _mockTransactionService.Setup(s => s.SelfTransferAsync(_testUserId, dto))
                .ReturnsAsync(response);

            // Act
            var result = await _controller.SelfTransfer(dto);

            // Assert
            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.Value.Should().BeEquivalentTo(response);
        }

        [Fact]
        public async Task GetTransactionHistory_ValidFilter_ReturnsPaginatedList()
        {
            // Arrange
            var filter = new TransactionFilterDto { AccountId = 1, Page = 1, PageSize = 10 };
            
            var transactions = new List<TransactionResponseDto> 
            { 
                new TransactionResponseDto { TransactionId = 1 } 
            };

            _mockTransactionService.Setup(s => s.GetTransactionHistoryAsync(_testUserId, filter))
                .ReturnsAsync(transactions);

            // Act
            var result = await _controller.GetTransactionHistory(filter);

            // Assert
            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            var pagedResponse = okResult.Value.Should().BeAssignableTo<PaginatedResponseDto<TransactionResponseDto>>().Subject;
            pagedResponse.Items.Should().HaveCount(1);
            pagedResponse.PageSize.Should().Be(10);
        }
    }
}
