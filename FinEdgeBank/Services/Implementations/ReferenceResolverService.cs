using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Common;
using FinEdgeBank.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Services.Implementations
{
    public class ReferenceResolverService : IReferenceResolverService
    {
        private readonly AppDbContext _context;

        public ReferenceResolverService(AppDbContext context)
        {
            _context = context;
        }

        public async Task<ReferenceResolutionDto> ResolveReferenceIdAsync(string referenceId)
        {
            if (string.IsNullOrWhiteSpace(referenceId))
                throw new ArgumentException("Reference ID cannot be empty.");

            referenceId = referenceId.Trim();
            
            // Fast prefix matching pattern
            if (referenceId.StartsWith("CUS", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.Users
                    .Where(u => u.CustomerRefId == referenceId)
                    .Select(u => u.UserId)
                    .FirstOrDefaultAsync();
                
                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "User", InternalId = id };
            }
            else if (referenceId.StartsWith("TXN", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.Transactions
                    .Where(t => t.TransactionRefId == referenceId)
                    .Select(t => t.TransactionId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "Transaction", InternalId = id };
            }
            else if (referenceId.StartsWith("RPY", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.LoanRepayments
                    .Where(r => r.RepaymentRefId == referenceId)
                    .Select(r => r.LoanRepaymentId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "LoanRepayment", InternalId = id };
            }
            else if (referenceId.StartsWith("LN", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.Loans
                    .Where(l => l.LoanRefId == referenceId)
                    .Select(l => l.LoanId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "Loan", InternalId = id };
            }
            else if (referenceId.StartsWith("BEN", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.Beneficiaries
                    .Where(b => b.BeneficiaryRefId == referenceId)
                    .Select(b => b.BeneficiaryId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "Beneficiary", InternalId = id };
            }
            else if (referenceId.StartsWith("AUD", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.AuditLogs
                    .Where(a => a.AuditRefId == referenceId)
                    .Select(a => a.AuditLogId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "AuditLog", InternalId = id };
            }
            else if (referenceId.StartsWith("BNK", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.Banks
                    .Where(b => b.BankRefId == referenceId)
                    .Select(b => b.BankId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "Bank", InternalId = id };
            }
            else if (referenceId.StartsWith("BR", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.Branches
                    .Where(b => b.BranchRefId == referenceId)
                    .Select(b => b.BranchId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "Branch", InternalId = id };
            }
            else if (referenceId.StartsWith("LT", StringComparison.OrdinalIgnoreCase))
            {
                var id = await _context.LoanTypes
                    .Where(l => l.LoanTypeCode == referenceId)
                    .Select(l => l.LoanTypeId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "LoanType", InternalId = id };
            }
            // Fallback for standard numeric strings like Account Numbers (sometimes used for transfers, length 12)
            else if (referenceId.Length >= 10 && referenceId.All(char.IsDigit))
            {
                var id = await _context.Accounts
                    .Where(a => a.AccountNumber == referenceId)
                    .Select(a => a.AccountId)
                    .FirstOrDefaultAsync();

                if (id != 0) return new ReferenceResolutionDto { ReferenceId = referenceId, EntityType = "Account", InternalId = id };
            }

            // Not found 
            throw new KeyNotFoundException($"Could not resolve internal ID for reference ID '{referenceId}'.");
        }
    }
}
