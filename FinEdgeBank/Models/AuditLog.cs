namespace FinEdgeBank.Models
{
    public class AuditLog
    {
        public int AuditLogId { get; set; }
        public string? AuditRefId { get; set; }
        public string Action { get; set; }
        public string EntityName { get; set; }
        public DateTime Timestamp { get; set; }
        public string? Description { get; set; }
        public int UserId { get; set; }
        public User User { get; set; }
    }
}
