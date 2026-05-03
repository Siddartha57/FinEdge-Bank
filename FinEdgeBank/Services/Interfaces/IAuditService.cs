namespace FinEdgeBank.Services.Interfaces
{
    public interface IAuditService
    {
        Task LogActionAsync(int userId, string action, string entityName, string? description = null);
        Task<List<DTOs.Audit.AuditLogDto>> GetAuditLogsAsync();
    }
}
