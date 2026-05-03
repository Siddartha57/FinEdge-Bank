using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Transaction
{
    public class TransferDto
    {
        [Required(ErrorMessage = "Source account is required")]
        public int FromAccountId { get; set; }
        public int? ToAccountId { get; set; }
        public int? BeneficiaryId { get; set; }
        [Required(ErrorMessage = "Amount is required")]
        [Range(1, double.MaxValue, ErrorMessage = "Amount must be greater than zero")]
        public decimal Amount { get; set; }
        [StringLength(200, ErrorMessage = "Remarks cannot exceed 200 characters")]
        public string? Remarks { get; set; }

        [Required(ErrorMessage = "Password is required for transfers")]
        public string Password { get; set; } = string.Empty;
    }
}
