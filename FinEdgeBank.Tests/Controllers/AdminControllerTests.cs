using FinEdgeBank.Controllers;
using FinEdgeBank.DTOs.User;
using FinEdgeBank.Services.Interfaces;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Xunit;

namespace FinEdgeBank.Tests.Controllers
{
    public class AdminControllerTests
    {
        private readonly Mock<IAdminService> _mockAdminService;
        private readonly Mock<IAuditService> _mockAuditService;
        private readonly AdminController _controller;

        public AdminControllerTests()
        {
            _mockAdminService = new Mock<IAdminService>();
            _mockAuditService = new Mock<IAuditService>();
            _controller = new AdminController(_mockAdminService.Object, _mockAuditService.Object);
        }

        [Fact]
        public async Task CreateEmployee_ValidData_ReturnsCreated()
        {
            var dto = new CreateEmployeeDto { FirstName = "John", LastName = "Doe", Email = "john@bank.com" };
            var response = new UserProfileDto { UserId = 1, FirstName = "John", LastName = "Doe", Email = "john@bank.com" };

            _mockAdminService.Setup(s => s.CreateEmployeeAsync(dto)).ReturnsAsync(response);

            var result = await _controller.CreateEmployee(dto);

            var objectResult = result.Should().BeOfType<ObjectResult>().Subject;
            objectResult.StatusCode.Should().Be(201);
        }

        [Fact]
        public async Task CreateEmployee_DuplicateEmail_ReturnsBadRequest()
        {
            var dto = new CreateEmployeeDto { FirstName = "John", LastName = "Doe", Email = "existing@bank.com" };

            _mockAdminService.Setup(s => s.CreateEmployeeAsync(dto))
                .ThrowsAsync(new InvalidOperationException("Email already exists."));

            var result = await _controller.CreateEmployee(dto);

            var badRequestResult = result.Should().BeOfType<BadRequestObjectResult>().Subject;
            badRequestResult.StatusCode.Should().Be(400);
        }

        [Fact]
        public async Task GetAllEmployees_ReturnsOkList()
        {
            var employees = new List<UserListDto>
            {
                new UserListDto { UserId = 1, FullName = "John Doe" },
                new UserListDto { UserId = 2, FullName = "Jane Smith" }
            };
            var filter = new UserFilterDto { Page = 1, PageSize = 10 };

            _mockAdminService.Setup(s => s.GetAllEmployeesAsync(filter)).ReturnsAsync(employees);

            var result = await _controller.GetAllEmployees(filter);

            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.StatusCode.Should().Be(200);
        }

        [Fact]
        public async Task ToggleEmployeeStatus_ValidId_ReturnsOk()
        {
            _mockAdminService.Setup(s => s.ToggleEmployeeStatusAsync(1))
                .ReturnsAsync("Employee status toggled successfully.");

            var result = await _controller.ToggleEmployeeStatus(1);

            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.StatusCode.Should().Be(200);
        }

        [Fact]
        public async Task ToggleEmployeeStatus_InvalidId_ReturnsNotFound()
        {
            _mockAdminService.Setup(s => s.ToggleEmployeeStatusAsync(999))
                .ThrowsAsync(new KeyNotFoundException("Employee not found."));

            var result = await _controller.ToggleEmployeeStatus(999);

            var notFoundResult = result.Should().BeOfType<NotFoundObjectResult>().Subject;
            notFoundResult.StatusCode.Should().Be(404);
        }

        [Fact]
        public async Task GetCustomerById_ValidId_ReturnsOk()
        {
            var customer = new UserProfileDto { UserId = 5, FirstName = "Customer", LastName = "A" };

            _mockAdminService.Setup(s => s.GetCustomerByIdAsync(5)).ReturnsAsync(customer);

            var result = await _controller.GetCustomerById(5);

            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            okResult.Value.Should().BeEquivalentTo(customer);
        }

        [Fact]
        public async Task GetCustomerById_InvalidId_ReturnsNotFound()
        {
            _mockAdminService.Setup(s => s.GetCustomerByIdAsync(999))
                .ThrowsAsync(new KeyNotFoundException("Customer not found."));

            var result = await _controller.GetCustomerById(999);

            result.Should().BeOfType<NotFoundObjectResult>();
        }
    }
}
