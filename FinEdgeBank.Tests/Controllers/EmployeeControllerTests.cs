using FinEdgeBank.Controllers;
using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.Services.Interfaces;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using System.Security.Claims;
using Xunit;

namespace FinEdgeBank.Tests.Controllers
{
    public class EmployeeControllerTests
    {
        private readonly Mock<IEmployeeService> _mockEmployeeService;
        private readonly Mock<IReportService> _mockReportService;
        private readonly Mock<IPdfStatementService> _mockPdfStatementService;
        private readonly EmployeeController _controller;
        private readonly int _empUserId = 99;

        public EmployeeControllerTests()
        {
            _mockEmployeeService = new Mock<IEmployeeService>();
            _mockReportService = new Mock<IReportService>();
            _mockPdfStatementService = new Mock<IPdfStatementService>();
            _controller = new EmployeeController(_mockEmployeeService.Object, _mockReportService.Object, _mockPdfStatementService.Object);

            var user = new ClaimsPrincipal(new ClaimsIdentity(new Claim[]
            {
                new Claim(ClaimTypes.NameIdentifier, _empUserId.ToString()),
                new Claim(ClaimTypes.Role, "Employee")
            }, "mock"));

            _controller.ControllerContext = new ControllerContext
            {
                HttpContext = new DefaultHttpContext { User = user }
            };
        }

        [Fact]
        public async Task ApproveAccount_ValidId_ReturnsOk()
        {
            _mockEmployeeService.Setup(s => s.ApproveAccountAsync(10, _empUserId))
                .ReturnsAsync("Account FEB001 approved successfully.");

            var result = await _controller.ApproveAccount(10);

            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.StatusCode.Should().Be(200);
        }

        [Fact]
        public async Task ApproveAccount_NotFound_Returns404()
        {
            _mockEmployeeService.Setup(s => s.ApproveAccountAsync(999, _empUserId))
                .ThrowsAsync(new KeyNotFoundException("Account not found."));

            var result = await _controller.ApproveAccount(999);

            result.Should().BeOfType<NotFoundObjectResult>();
        }

        [Fact]
        public async Task RejectAccount_ValidId_ReturnsOk()
        {
            _mockEmployeeService.Setup(s => s.RejectAccountAsync(10, _empUserId))
                .ReturnsAsync("Account FEB001 rejected and removed.");

            var result = await _controller.RejectAccount(10);

            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.StatusCode.Should().Be(200);
        }

        [Fact]
        public async Task ApproveLoan_ValidDto_ReturnsOk()
        {
            var dto = new LoanApprovalDto { LoanId = 1, IsApproved = true, Remarks = "OK" };

            _mockEmployeeService.Setup(s => s.ApproveLoanAsync(_empUserId, dto))
                .ReturnsAsync("Loan approved successfully.");

            var result = await _controller.ApproveLoan(dto);

            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.StatusCode.Should().Be(200);
        }

        [Fact]
        public async Task DisburseLoan_ValidId_ReturnsOk()
        {
            var responseDto = new LoanResponseDto { LoanId = 1, Status = "Disbursed" };

            _mockEmployeeService.Setup(s => s.DisburseLoanAsync(_empUserId, 1))
                .ReturnsAsync(responseDto);

            var result = await _controller.DisburseLoan(1);

            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.StatusCode.Should().Be(200);
        }

        [Fact]
        public async Task DisburseLoan_NotApproved_ReturnsBadRequest()
        {
            _mockEmployeeService.Setup(s => s.DisburseLoanAsync(_empUserId, 1))
                .ThrowsAsync(new InvalidOperationException("Only approved loans can be disbursed."));

            var result = await _controller.DisburseLoan(1);

            var badRequest = result.Should().BeOfType<BadRequestObjectResult>().Subject;
            badRequest.StatusCode.Should().Be(400);
        }
    }
}
