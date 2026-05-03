using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Transaction
{
    public class AccountTransferDto
    {
        [Required(ErrorMessage = "Source account is required")]
        public int FromAccountId { get; set; }

        [Required(ErrorMessage = "Receiver account number is required")]
        public string ReceiverAccountNumber { get; set; }

        [Required(ErrorMessage = "Receiver name is required")]
        public string ReceiverName { get; set; }

        [Required(ErrorMessage = "Bank name is required")]
        public string BankName { get; set; }

        [Required(ErrorMessage = "Branch name is required")]
        public string BranchName { get; set; }

        [Required(ErrorMessage = "IFSC code is required")]
        public string IFSCCode { get; set; }

        [Required(ErrorMessage = "Amount is required")]
        [Range(1, double.MaxValue, ErrorMessage = "Amount must be greater than zero")]
        public decimal Amount { get; set; }

        [StringLength(200, ErrorMessage = "Remarks cannot exceed 200 characters")]
        public string? Remarks { get; set; }

        [Required(ErrorMessage = "Password is required for transfers")]
        public string Password { get; set; } = string.Empty;
    }
}
