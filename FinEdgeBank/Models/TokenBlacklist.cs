using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.Models
{
    public class TokenBlacklist
    {
        [Key]
        public string Token { get; set; }
        
        [Required]
        public DateTime ExpiryDate { get; set; }
    }
}
