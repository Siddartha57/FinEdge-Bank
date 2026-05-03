using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Account
{
    public class OpenAccountDto
    {
        [Required(ErrorMessage = "Account type is required")]
        public string? AccountType { get; set; }

        [Required(ErrorMessage = "Branch is required")]
        public int BranchId { get; set; }

        [Required(ErrorMessage = "Initial deposit is required")]
        [Range(500, double.MaxValue, ErrorMessage = "Initial deposit must be at least ₹500")]
        public decimal InitialDeposit { get; set; }

        public string? NomineeDetails { get; set; }

        /// <summary>
        /// Optional: ID of an existing active account to fund the new account.
        /// If null, the deposit will be treated as a cash deposit by the employee upon approval.
        /// </summary>
        public int? FundingAccountId { get; set; }
    }
}
