using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Account
{
    public class AccountClosureDto
    {
        [Required(ErrorMessage = "Password is required to request an account closure")]
        public string Password { get; set; } = string.Empty;
    }
}
