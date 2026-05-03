using System.ComponentModel.DataAnnotations;

namespace FinEdgeBank.DTOs.Feedback
{
    public class FeedbackCreateDto
    {
        [Required]
        public string EmailOrPhoneNumber { get; set; }

        [Required]
        [Range(1, 5)]
        public int Rating { get; set; }

        [MaxLength(1000)]
        public string Comments { get; set; }
    }
}
