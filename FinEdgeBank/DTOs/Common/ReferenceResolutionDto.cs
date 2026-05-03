namespace FinEdgeBank.DTOs.Common
{
    public class ReferenceResolutionDto
    {
        public string ReferenceId { get; set; } = string.Empty;
        public string EntityType { get; set; } = string.Empty;
        public int InternalId { get; set; }
    }
}
