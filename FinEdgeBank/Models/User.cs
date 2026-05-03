using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;
using System.Data;
using System.Security.Principal;

namespace FinEdgeBank.Models
{
    public class User
    {
        public int UserId { get; set; }
        public string? CustomerRefId { get; set; }
        public string FirstName { get; set; }
        public string LastName { get; set; }
        public string Email { get; set; }
        public string PasswordHash { get; set; }
        public string PhoneNumber { get; set; }
        public string Gender { get; set; }
        public DateTime DateOfBirth { get; set; }
        public int RoleId { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime? UpdatedAt { get; set; }
        public string? ProfileImageUrl { get; set; }
        public DateTime? LastLoginAt { get; set; }

        public string? ResetPasswordOTP { get; set; }
        public DateTime? ResetPasswordOTPExpiry { get; set; }

        public Role Role { get; set; }
        public CustomerDetail CustomerDetail { get; set; }
        public ICollection<Account> Accounts { get; set; }

        public ICollection<Loan> Loans { get; set; }

        public ICollection<Beneficiary> Beneficiaries { get; set; }

        public ICollection<AuditLog> AuditLogs { get; set; }

        public ICollection<Feedback> Feedbacks { get; set; }
    }
}
