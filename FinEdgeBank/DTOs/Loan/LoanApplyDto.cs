using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Loan
{
    public class LoanApplyDto
    {
        [Required(ErrorMessage = "Loan type is required")]
        public int LoanTypeId { get; set; }

        [Required(ErrorMessage = "Account is required")]
        public int AccountId { get; set; }

        [Required(ErrorMessage = "Loan amount is required")]
        [Range(1, double.MaxValue, ErrorMessage = "Loan amount must be greater than zero")]
        public decimal LoanAmount { get; set; }

        [Required(ErrorMessage = "Tenure is required")]
        [Range(1, int.MaxValue, ErrorMessage = "Tenure must be at least 1 month")]
        public int TenureMonths { get; set; }
    }
}
