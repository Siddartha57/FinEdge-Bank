using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Beneficiary
{
    public class AddBeneficiaryDto
    {
        [Required(ErrorMessage = "Beneficiary name is required")]
        [StringLength(100, MinimumLength = 2, ErrorMessage = "Beneficiary name must be between 2 and 100 characters")]
        public string? BeneficiaryName { get; set; }

        [Required(ErrorMessage = "Account number is required")]
        [StringLength(20, MinimumLength = 8, ErrorMessage = "Account number must be between 8 and 20 characters")]
        public string? AccountNumber { get; set; }

        [Required(ErrorMessage = "Bank name is required")]
        [StringLength(100)]
        public string? BankName { get; set; }

        [Required(ErrorMessage = "Branch name is required")]
        [StringLength(100)]
        public string? BranchName { get; set; }

        public string? IFSCCode { get; set; }

        [Required(ErrorMessage = "Password is required to add an external beneficiary")]
        public string? Password { get; set; }
    }
}
