namespace FinEdgeBank.Models
{
    public class CustomerDetail
    {
        public int CustomerId { get; set; }
        public string PANNumber { get; set; }
        public string AadhaarNumber { get; set; }
        public string? Address { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string? Pincode { get; set; }
        public string? Nationality { get; set; }
        public User User { get; set; }
    }
}
