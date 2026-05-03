using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Transaction
{
    public class WithdrawalRequestDto
    {
        [Required(ErrorMessage = "Account is required")]
        public int AccountId { get; set; }

        [Required(ErrorMessage = "Amount is required")]
        [Range(1, double.MaxValue, ErrorMessage = "Amount must be greater than zero")]
        public decimal Amount { get; set; }

        [Required(ErrorMessage = "Password is required for withdrawals")]
        public string Password { get; set; } = string.Empty;
    }
}
