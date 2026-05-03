using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Auth;
using FinEdgeBank.DTOs.User;
using FinEdgeBank.Helpers;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;

namespace FinEdgeBank.Services.Implementations
{
    public class AuthService : IAuthService
    {
        private readonly AppDbContext _context;
        private readonly IConfiguration _configuration;
        private readonly IMapper _mapper;
        private readonly ILogger<AuthService> _logger;
        private readonly INotificationService _notificationService;

        public AuthService(
            AppDbContext context,
            IConfiguration configuration,
            IMapper mapper,
            ILogger<AuthService> logger,
            INotificationService notificationService)
        {
            _context = context;
            _configuration = configuration;
            _mapper = mapper;
            _logger = logger;
            _notificationService = notificationService;
        }

        public async Task<LoginResponseDto> LoginAsync(LoginRequestDto request)
        {
            var user = await _context.Users
                .Include(u => u.Role)
                .FirstOrDefaultAsync(u => u.Email == request.Email);

            if (user == null)
            {
                _logger.LogWarning("Login failed: email {Email} not found", request.Email);
                throw new UnauthorizedAccessException("Invalid email or password.");
            }

            if (!BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
                throw new UnauthorizedAccessException("Invalid email or password.");

            if (!user.IsActive)
            {
                _logger.LogWarning("Login failed: account deactivated for UserId {UserId}", user.UserId);
                throw new UnauthorizedAccessException("Your account has been deactivated. Please contact support.");
            }

            // Update last login timestamp
            user.LastLoginAt = DateTimeHelper.Now;
            await _context.SaveChangesAsync();

            var token = GenerateJwtToken(user);
            var expiration = DateTimeHelper.Now.AddMinutes(Convert.ToDouble(_configuration["Jwt:ExpirationInMinutes"]));

            _logger.LogInformation("User {UserId} ({Email}) logged in successfully as {Role}", user.UserId, user.Email, user.Role.RoleName);

            return new LoginResponseDto
            {
                Token = token,
                Expiration = expiration,
                UserId = user.UserId,
                CustomerRefId = user.CustomerRefId,
                FullName = $"{user.FirstName} {user.LastName}",
                Email = user.Email,
                Role = user.Role.RoleName
            };
        }

        public async Task<LoginResponseDto> RegisterAsync(RegisterRequestDto request)
        {
            // Password confirmation check
            if (request.Password != request.ConfirmPassword)
                throw new InvalidOperationException("Password and Confirm Password do not match.");

            // Duplicate email check
            var emailExists = await _context.Users.AnyAsync(u => u.Email == request.Email);
            if (emailExists)
                throw new InvalidOperationException("A user with this email already exists.");

            // Duplicate PAN check
            var panExists = await _context.CustomerDetails.AnyAsync(cd => cd.PANNumber == request.PANNumber);
            if (panExists)
                throw new InvalidOperationException("A user with this PAN number already exists.");

            // Duplicate Aadhaar check
            var aadhaarExists = await _context.CustomerDetails.AnyAsync(cd => cd.AadhaarNumber == request.AadhaarNumber);
            if (aadhaarExists)
                throw new InvalidOperationException("A user with this Aadhaar number already exists.");

            var customerRole = await _context.Roles.FirstOrDefaultAsync(r => r.RoleName == "Customer");
            if (customerRole == null)
                throw new KeyNotFoundException("Customer role not found. Please seed the roles table.");

            var user = _mapper.Map<User>(request);
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password);
            user.RoleId = customerRole.RoleId;
            user.IsActive = true;
            user.CreatedAt = DateTimeHelper.Now;

            _context.Users.Add(user);
            await _context.SaveChangesAsync();

            // Generate realistic customer reference ID
            user.CustomerRefId = ReferenceIdGenerator.Generate("CUS", user.UserId);
            await _context.SaveChangesAsync();

            var customerDetail = _mapper.Map<CustomerDetail>(request);
            customerDetail.CustomerId = user.UserId;

            _context.CustomerDetails.Add(customerDetail);
            await _context.SaveChangesAsync();

            user.Role = customerRole;

            var token = GenerateJwtToken(user);
            var expiration = DateTimeHelper.Now.AddMinutes(Convert.ToDouble(_configuration["Jwt:ExpirationInMinutes"]));

            return new LoginResponseDto
            {
                Token = token,
                Expiration = expiration,
                UserId = user.UserId,
                CustomerRefId = user.CustomerRefId,
                FullName = $"{user.FirstName} {user.LastName}",
                Email = user.Email,
                Role = customerRole.RoleName
            };
        }

        // ───────────────────── PROFILE MANAGEMENT ─────────────────────

        public async Task<UserProfileDto> GetProfileAsync(int userId)
        {
            var user = await _context.Users
                .Include(u => u.Role)
                .Include(u => u.CustomerDetail)
                .FirstOrDefaultAsync(u => u.UserId == userId);

            if (user == null)
                throw new KeyNotFoundException("User not found.");

            if (!user.IsActive)
                throw new InvalidOperationException("Your account has been deactivated. Please contact the bank.");

            return _mapper.Map<UserProfileDto>(user);
        }

        public async Task<UserProfileDto> UpdateProfileAsync(int userId, UpdateProfileDto dto)
        {
            var user = await _context.Users
                .Include(u => u.Role)
                .Include(u => u.CustomerDetail)
                .FirstOrDefaultAsync(u => u.UserId == userId);

            if (user == null)
                throw new KeyNotFoundException("User not found.");

            if (!user.IsActive)
                throw new InvalidOperationException("Your account has been deactivated. Cannot update profile.");

            // Only allow editing PhoneNumber and Gender (KYC-locked fields are not editable)
            user.PhoneNumber = dto.PhoneNumber!;
            user.Gender = dto.Gender!;
            user.UpdatedAt = DateTimeHelper.Now;

            // Update customer detail fields (only for customers)
            if (user.CustomerDetail != null)
            {
                if (dto.Address != null) user.CustomerDetail.Address = dto.Address;
                if (dto.City != null) user.CustomerDetail.City = dto.City;
                if (dto.State != null) user.CustomerDetail.State = dto.State;
                if (dto.Pincode != null) user.CustomerDetail.Pincode = dto.Pincode;
                if (dto.Nationality != null) user.CustomerDetail.Nationality = dto.Nationality;
            }

            await _context.SaveChangesAsync();

            _logger.LogInformation("Profile updated for UserId {UserId}", userId);

            return _mapper.Map<UserProfileDto>(user);
        }

        public async Task<string> ChangePasswordAsync(int userId, ChangePasswordDto dto)
        {
            var user = await _context.Users.FindAsync(userId);

            if (user == null)
                throw new KeyNotFoundException("User not found.");

            if (!user.IsActive)
                throw new InvalidOperationException("Your account has been deactivated. Cannot change password.");

            if (!BCrypt.Net.BCrypt.Verify(dto.CurrentPassword, user.PasswordHash))
                throw new InvalidOperationException("Current password is incorrect.");

            if (dto.CurrentPassword == dto.NewPassword)
                throw new InvalidOperationException("New password cannot be the same as the current password.");

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
            user.UpdatedAt = DateTimeHelper.Now;

            await _context.SaveChangesAsync();

            return "Password changed successfully.";
        }

        // ═══════════════════ PASSWORD RESET (OTP) ═══════════════════

        public async Task<string> ForgotPasswordAsync(ForgotPasswordDto dto)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);
            if (user == null)
            {
                // To prevent email enumeration, return a generic success message even if not found
                return "If the email is registered, an OTP will be sent.";
            }

            if (!user.IsActive)
                throw new InvalidOperationException("Account is deactivated. Cannot reset password.");

            // Generate 6-digit random OTP
            var otp = new Random().Next(100000, 999999).ToString();
            
            // Set OTP and 10 min expiration
            user.ResetPasswordOTP = otp;
            user.ResetPasswordOTPExpiry = DateTimeHelper.Now.AddMinutes(10);
            await _context.SaveChangesAsync();

            // Send Email
            await _notificationService.NotifyPasswordResetOtpAsync(user.Email, $"{user.FirstName} {user.LastName}", otp);

            return "If the email is registered, an OTP will be sent.";
        }

        public async Task<string> ResetPasswordWithOtpAsync(ResetPasswordDto dto)
        {
            var user = await _context.Users.FirstOrDefaultAsync(u => u.Email == dto.Email);
            if (user == null)
                throw new KeyNotFoundException("Invalid email or OTP."); // Hide whether email exists or not

            if (!user.IsActive)
                throw new InvalidOperationException("Account is deactivated.");

            if (user.ResetPasswordOTP != dto.OTP)
                throw new UnauthorizedAccessException("Invalid OTP.");

            if (user.ResetPasswordOTPExpiry < DateTimeHelper.Now)
                throw new UnauthorizedAccessException("OTP has expired. Please request a new one.");

            // Update Password
            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(dto.NewPassword);
            
            // Clear OTP fields
            user.ResetPasswordOTP = null;
            user.ResetPasswordOTPExpiry = null;
            user.UpdatedAt = DateTimeHelper.Now;

            await _context.SaveChangesAsync();

            return "Password has been reset successfully.";
        }

        private string GenerateJwtToken(User user)
        {
            var jwtSettings = _configuration.GetSection("Jwt");
            var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSettings["Key"]!));
            var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

            var claims = new[]
            {
                new Claim(JwtRegisteredClaimNames.Sub, user.UserId.ToString()),
                new Claim(JwtRegisteredClaimNames.Email, user.Email),
                new Claim(ClaimTypes.Name, $"{user.FirstName} {user.LastName}"),
                new Claim(ClaimTypes.Role, user.Role.RoleName),
                new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
            };

            var token = new JwtSecurityToken(
                issuer: jwtSettings["Issuer"],
                audience: jwtSettings["Audience"],
                claims: claims,
                expires: DateTime.UtcNow.AddMinutes(Convert.ToDouble(jwtSettings["ExpirationInMinutes"])),
                signingCredentials: credentials
            );

            return new JwtSecurityTokenHandler().WriteToken(token);
        }

        public async Task<string> LogoutAsync(string token)
        {
            if (string.IsNullOrWhiteSpace(token))
                return "Valid token required.";

            var blacklist = new Models.TokenBlacklist
            {
                Token = token,
                ExpiryDate = DateTime.UtcNow.AddMinutes(Convert.ToDouble(_configuration["Jwt:ExpirationInMinutes"]))
            };

            _context.TokenBlacklists.Add(blacklist);
            await _context.SaveChangesAsync();

            return "Logged out successfully.";
        }
    }
}

