using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Auth;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using FinEdgeBank.Services.Implementations;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Xunit;

namespace FinEdgeBank.Tests.Services
{
    public class AuthServiceTests
    {
        private readonly Mock<IConfiguration> _mockConfiguration;
        private readonly Mock<IMapper> _mockMapper;
        private readonly Mock<INotificationService> _mockNotificationService;

        public AuthServiceTests()
        {
            _mockConfiguration = new Mock<IConfiguration>();
            _mockMapper = new Mock<IMapper>();
            _mockNotificationService = new Mock<INotificationService>();

            // Setup mock config for JWT
            _mockConfiguration.SetupGet(x => x[It.Is<string>(s => s == "Jwt:Key")]).Returns("ThisIsAVerySecretKeyForJWTSuperSecretKey123!");
            _mockConfiguration.SetupGet(x => x[It.Is<string>(s => s == "Jwt:Issuer")]).Returns("FinEdgeBank");
            _mockConfiguration.SetupGet(x => x[It.Is<string>(s => s == "Jwt:Audience")]).Returns("FinEdgeBankUsers");
            _mockConfiguration.SetupGet(x => x[It.Is<string>(s => s == "Jwt:ExpirationInMinutes")]).Returns("60");

            var jwtSection = new Mock<IConfigurationSection>();
            jwtSection.Setup(x => x["Key"]).Returns("ThisIsAVerySecretKeyForJWTSuperSecretKey123!");
            jwtSection.Setup(x => x["Issuer"]).Returns("FinEdgeBank");
            jwtSection.Setup(x => x["Audience"]).Returns("FinEdgeBankUsers");
            jwtSection.Setup(x => x["ExpirationInMinutes"]).Returns("60");
            _mockConfiguration.Setup(x => x.GetSection("Jwt")).Returns(jwtSection.Object);
        }

        private async Task<AppDbContext> GetDbContext()
        {
            var options = new DbContextOptionsBuilder<AppDbContext>()
                .UseInMemoryDatabase(databaseName: Guid.NewGuid().ToString())
                .Options;

            var context = new AppDbContext(options);

            // Seed roles
            context.Roles.Add(new Role { RoleId = 1, RoleName = "Customer" });
            context.Roles.Add(new Role { RoleId = 2, RoleName = "Employee" });
            await context.SaveChangesAsync();

            return context;
        }

        [Fact]
        public async Task LoginAsync_ValidCredentials_ReturnsLoginResponseDto()
        {
            // Arrange
            using var context = await GetDbContext();
            
            var password = "Password123";
            var passwordHash = BCrypt.Net.BCrypt.HashPassword(password);
            var role = await context.Roles.FirstAsync(r => r.RoleName == "Customer");

            var user = new User
            {
                Email = "test@example.com",
                FirstName = "Test",
                LastName = "User",
                PhoneNumber = "1234567890",
                PasswordHash = passwordHash,
                Gender = "Male",
                IsActive = true,
                RoleId = role.RoleId,
                Role = role
            };

            context.Users.Add(user);
            await context.SaveChangesAsync();

            var service = new AuthService(context, _mockConfiguration.Object, _mockMapper.Object, NullLogger<AuthService>.Instance, _mockNotificationService.Object);
            var request = new LoginRequestDto { Email = "test@example.com", Password = password };

            // Act
            var result = await service.LoginAsync(request);

            // Assert
            result.Should().NotBeNull();
            result.Token.Should().NotBeNullOrEmpty();
            result.Email.Should().Be("test@example.com");
            result.Role.Should().Be("Customer");
        }

        [Fact]
        public async Task LoginAsync_InvalidEmail_ThrowsUnauthorizedAccessException()
        {
            using var context = await GetDbContext();
            var service = new AuthService(context, _mockConfiguration.Object, _mockMapper.Object, NullLogger<AuthService>.Instance, _mockNotificationService.Object);
            var request = new LoginRequestDto { Email = "wrong@example.com", Password = "password" };

            // Act
            Func<Task> act = async () => await service.LoginAsync(request);

            // Assert
            await act.Should().ThrowAsync<UnauthorizedAccessException>()
                .WithMessage("Invalid email or password.");
        }

        [Fact]
        public async Task LoginAsync_InactiveUser_ThrowsUnauthorizedAccessException()
        {
            // Arrange
            using var context = await GetDbContext();
            var passwordHash = BCrypt.Net.BCrypt.HashPassword("password");
            
            context.Users.Add(new User
            {
                Email = "test@example.com",
                PasswordHash = passwordHash,
                IsActive = false,
                Role = await context.Roles.FirstAsync(r => r.RoleName == "Customer"),
                FirstName = "Test",
                LastName = "User",
                PhoneNumber = "123",
                Gender = "Male"
            });
            await context.SaveChangesAsync();

            var service = new AuthService(context, _mockConfiguration.Object, _mockMapper.Object, NullLogger<AuthService>.Instance, _mockNotificationService.Object);
            var request = new LoginRequestDto { Email = "test@example.com", Password = "password" };

            // Act
            Func<Task> act = async () => await service.LoginAsync(request);

            // Assert
            await act.Should().ThrowAsync<UnauthorizedAccessException>()
                .WithMessage("Your account has been deactivated. Please contact support.");
        }
    }
}
