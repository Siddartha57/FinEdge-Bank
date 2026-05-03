namespace FinEdgeBank.DTOs.Feedback
{
    public class FeedbackResponseDto
    {
        public int FeedbackId { get; set; }
        public string CustomerName { get; set; }
        public int Rating { get; set; }
        public string Comments { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
