using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Audit;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.DTOs.User;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IAdminService
    {
        // Employee Management
        Task<UserProfileDto> CreateEmployeeAsync(CreateEmployeeDto dto);
        Task<List<UserListDto>> GetAllEmployeesAsync(UserFilterDto filter);
        Task<string> ToggleEmployeeStatusAsync(int userId);

        // Customer Management
        Task<List<UserListDto>> GetAllCustomersAsync(UserFilterDto filter);
        Task<UserProfileDto> GetCustomerByIdAsync(int userId);
        Task<CustomerComprehensiveDto> GetComprehensiveCustomerDetailsAsync(int customerId, TransactionFilterDto filter);
        Task<CustomerComprehensiveDto> SearchCustomerOverviewAsync(string searchTerm, TransactionFilterDto filter);
        Task<string> ToggleCustomerStatusAsync(int userId);

        // Admin Dashboard (read-only)
        Task<List<AccountResponseDto>> GetAllAccountsAsync(AccountFilterDto filter);
        Task<List<TransactionResponseDto>> GetAllTransactionsAsync(TransactionFilterDto filter);
        Task<List<LoanResponseDto>> GetAllLoansAsync(LoanFilterDto filter);
    }
}
