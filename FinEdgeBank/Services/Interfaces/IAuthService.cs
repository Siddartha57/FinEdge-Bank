using FinEdgeBank.DTOs.Auth;
using FinEdgeBank.DTOs.User;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IAuthService
    {
        Task<LoginResponseDto> LoginAsync(LoginRequestDto request);
        Task<LoginResponseDto> RegisterAsync(RegisterRequestDto request);
        Task<UserProfileDto> GetProfileAsync(int userId);
        Task<UserProfileDto> UpdateProfileAsync(int userId, UpdateProfileDto dto);
        Task<string> ChangePasswordAsync(int userId, ChangePasswordDto dto);

        // ═══════════════════ PASSWORD RESET (OTP) ═══════════════════
        Task<string> ForgotPasswordAsync(ForgotPasswordDto dto);
        Task<string> ResetPasswordWithOtpAsync(ResetPasswordDto dto);
        Task<string> LogoutAsync(string token);
    }
}
