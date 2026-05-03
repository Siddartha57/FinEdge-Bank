using FinEdgeBank.Controllers;
using FinEdgeBank.DTOs.Auth;
using FinEdgeBank.Services.Interfaces;
using FluentAssertions;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Xunit;

namespace FinEdgeBank.Tests.Controllers
{
    public class AuthControllerTests
    {
        private readonly Mock<IAuthService> _mockAuthService;
        private readonly AuthController _controller;

        public AuthControllerTests()
        {
            _mockAuthService = new Mock<IAuthService>();
            _controller = new AuthController(_mockAuthService.Object);
        }

        [Fact]
        public async Task Login_ValidCredentials_ReturnsOkResultWithToken()
        {
            // Arrange
            var loginDto = new LoginRequestDto { Email = "test@example.com", Password = "Password123" };
            var expectedResponse = new LoginResponseDto { Token = "dummy_jwt_token", Role = "Customer" };

            _mockAuthService.Setup(s => s.LoginAsync(loginDto))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _controller.Login(loginDto);

            // Assert
            var okResult = result.Should().BeOfType<OkObjectResult>().Subject;
            var returnValue = okResult.Value.Should().BeAssignableTo<LoginResponseDto>().Subject;
            
            returnValue.Token.Should().Be(expectedResponse.Token);
            returnValue.Role.Should().Be(expectedResponse.Role);
            
            _mockAuthService.Verify(s => s.LoginAsync(loginDto), Times.Once);
        }

        [Fact]
        public async Task Login_InvalidCredentials_ReturnsUnauthorized()
        {
            // Arrange
            var loginDto = new LoginRequestDto { Email = "wrong@example.com", Password = "WrongPassword" };

            _mockAuthService.Setup(s => s.LoginAsync(loginDto))
                .ThrowsAsync(new UnauthorizedAccessException("Invalid email or password."));

            // Act
            var result = await _controller.Login(loginDto);

            // Assert
            var unauthorizedResult = result.Should().BeOfType<UnauthorizedObjectResult>().Subject;
            unauthorizedResult.StatusCode.Should().Be(401);
            
            _mockAuthService.Verify(s => s.LoginAsync(loginDto), Times.Once);
        }

        [Fact]
        public async Task Register_ValidData_ReturnsCreatedResult()
        {
            // Arrange
            var registerDto = new RegisterRequestDto 
            { 
                FirstName = "Test", 
                LastName = "User", 
                Email = "test@example.com", 
                Password = "Password123" 
            };
            var expectedResponse = new LoginResponseDto { Token = "new_jwt_token", Role = "Customer" };

            _mockAuthService.Setup(s => s.RegisterAsync(registerDto))
                .ReturnsAsync(expectedResponse);

            // Act
            var result = await _controller.Register(registerDto);

            // Assert
            var objectResult = result.Should().BeOfType<ObjectResult>().Subject;
            objectResult.StatusCode.Should().Be(201);
            
            var returnValue = objectResult.Value.Should().BeAssignableTo<LoginResponseDto>().Subject;
            returnValue.Token.Should().Be(expectedResponse.Token);
            
            _mockAuthService.Verify(s => s.RegisterAsync(registerDto), Times.Once);
        }

        [Fact]
        public async Task Register_ExistingEmail_ReturnsConflict()
        {
            // Arrange
            var registerDto = new RegisterRequestDto 
            { 
                FirstName = "Test", 
                LastName = "User", 
                Email = "existing@example.com", 
                Password = "Password123" 
            };

            _mockAuthService.Setup(s => s.RegisterAsync(registerDto))
                .ThrowsAsync(new InvalidOperationException("Email is already registered."));

            // Act
            var result = await _controller.Register(registerDto);

            // Assert
            var conflictResult = result.Should().BeOfType<ConflictObjectResult>().Subject;
            conflictResult.StatusCode.Should().Be(409);
            
            _mockAuthService.Verify(s => s.RegisterAsync(registerDto), Times.Once);
        }
    }
}
