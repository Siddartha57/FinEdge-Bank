using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Loan
{
    public class PayEmiDto
    {
        [Required(ErrorMessage = "Password is required to process EMI Payment")]
        public string Password { get; set; } = string.Empty;
    }
}
