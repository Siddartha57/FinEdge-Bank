using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Loan
{
    public class LoanApprovalDto
    {
        [Required(ErrorMessage = "Loan ID is required")]
        public int LoanId { get; set; }

        [Required(ErrorMessage = "Approval decision is required")]
        public bool IsApproved { get; set; }

        [StringLength(500, ErrorMessage = "Remarks cannot exceed 500 characters")]
        public string? Remarks { get; set; }
    }
}
