using AutoMapper;
using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Audit;
using FinEdgeBank.Helpers;
using FinEdgeBank.Models;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class AuditService : IAuditService
    {
        private readonly AppDbContext _context;
        private readonly IMapper _mapper;
        private readonly ILogger<AuditService> _logger;

        public AuditService(AppDbContext context, IMapper mapper, ILogger<AuditService> logger)
        {
            _context = context;
            _mapper = mapper;
            _logger = logger;
        }

        public async Task LogActionAsync(int userId, string action, string entityName, string? description = null)
        {
            var auditLog = new AuditLog
            {
                Action = action,
                EntityName = entityName,
                Timestamp = DateTimeHelper.Now,
                Description = description,
                UserId = userId
            };

            _context.AuditLogs.Add(auditLog);
            await _context.SaveChangesAsync();

            // Generate realistic audit reference ID
            auditLog.AuditRefId = ReferenceIdGenerator.Generate("AUD", auditLog.AuditLogId);
            await _context.SaveChangesAsync();

            _logger.LogInformation("Audit: {Action} on {Entity} by UserId {UserId} — {Desc}", action, entityName, userId, description);
        }

        public async Task<List<AuditLogDto>> GetAuditLogsAsync()
        {
            var logs = await _context.AuditLogs
                .Include(a => a.User)
                .OrderByDescending(a => a.Timestamp)
                .ToListAsync();

            return _mapper.Map<List<AuditLogDto>>(logs);
        }
    }
}
