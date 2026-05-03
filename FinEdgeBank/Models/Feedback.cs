using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace FinEdgeBank.Models
{
    public class Feedback
    {
        public int FeedbackId { get; set; }
        
        public int UserId { get; set; }
        
        [Range(1, 5)]
        public int Rating { get; set; }
        
        public string Comments { get; set; }
        
        public DateTime CreatedAt { get; set; }
        
        public User User { get; set; }
    }
}
