using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Transaction
{
    public class WithdrawDto
    {
        [Required(ErrorMessage = "Account is required")]
        public int AccountId { get; set; }

        [Required(ErrorMessage = "Amount is required")]
        public decimal Amount { get; set; }

        [StringLength(200, ErrorMessage = "Remarks cannot exceed 200 characters")]
        public string? Remarks { get; set; }
    }
}
