using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IAccountService
    {
        Task<AccountResponseDto> OpenAccountAsync(int userId, OpenAccountDto request);
        Task<PaginatedResponseDto<AccountResponseDto>> GetMyAccountsAsync(int userId, int page = 1, int pageSize = 10);
        Task<AccountSummaryDto> GetAccountBalanceAsync(int userId, int accountId);
        Task<string> RequestAccountClosureAsync(int userId, int accountId, string password);
    }
}
