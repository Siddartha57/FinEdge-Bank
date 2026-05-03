namespace FinEdgeBank.DTOs.User
{
    public class UserProfileDto
    {
        public int UserId { get; set; }
        public string? CustomerRefId { get; set; }
        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? Email { get; set; }
        public string? PhoneNumber { get; set; }
        public string? Gender { get; set; }
        public DateTime DateOfBirth { get; set; }
        public string? ProfileImageUrl { get; set; }
        public DateTime? LastLoginAt { get; set; }
        public string? Role { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public CustomerDetailDto? CustomerDetail { get; set; }
    }
}
