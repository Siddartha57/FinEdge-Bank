using System.Security.Claims;
using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.DTOs.User;
using FinEdgeBank.Helpers;
using FinEdgeBank.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinEdgeBank.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin")]
    public class AdminController : ControllerBase
    {
        private readonly IAdminService _adminService;
        private readonly IAuditService _auditService;

        public AdminController(IAdminService adminService, IAuditService auditService)
        {
            _adminService = adminService;
            _auditService = auditService;
        }

        // ───────────────────── EMPLOYEE MANAGEMENT ─────────────────────

        [HttpPost("employee")]
        public async Task<IActionResult> CreateEmployee([FromBody] CreateEmployeeDto dto)
        {
            try
            {
                var result = await _adminService.CreateEmployeeAsync(dto);
                return StatusCode(201, result);
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        [HttpGet("employees")]
        public async Task<IActionResult> GetAllEmployees([FromQuery] UserFilterDto filter)
        {
            try
            {
                var employees = await _adminService.GetAllEmployeesAsync(filter);
                return Ok(PaginationHelper.Paginate(employees, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve employees.", detail = ex.Message });
            }
        }

        [HttpPut("employee/{id}/toggle-status")]
        public async Task<IActionResult> ToggleEmployeeStatus(int id)
        {
            try
            {
                var message = await _adminService.ToggleEmployeeStatusAsync(id);
                return Ok(new { message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        // ───────────────────── CUSTOMER MANAGEMENT ─────────────────────

        [HttpGet("customers")]
        public async Task<IActionResult> GetAllCustomers([FromQuery] UserFilterDto filter)
        {
            try
            {
                var customers = await _adminService.GetAllCustomersAsync(filter);
                return Ok(PaginationHelper.Paginate(customers, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve customers.", detail = ex.Message });
            }
        }

        [HttpGet("customer/{id}")]
        public async Task<IActionResult> GetCustomerById(int id)
        {
            try
            {
                var customer = await _adminService.GetCustomerByIdAsync(id);
                return Ok(customer);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        [HttpGet("customer/{id}/comprehensive")]
        public async Task<IActionResult> GetComprehensiveCustomerDetails(int id, [FromQuery] TransactionFilterDto filter)
        {
            try
            {
                var customer = await _adminService.GetComprehensiveCustomerDetailsAsync(id, filter);
                return Ok(customer);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        [HttpPut("customer/{id}/toggle-status")]
        public async Task<IActionResult> ToggleCustomerStatus(int id)
        {
            try
            {
                var message = await _adminService.ToggleCustomerStatusAsync(id);
                return Ok(new { message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        // ───────────────────── DASHBOARD (Read-only) ─────────────────────

        [HttpGet("accounts")]
        public async Task<IActionResult> GetAllAccounts([FromQuery] AccountFilterDto filter)
        {
            try
            {
                var accounts = await _adminService.GetAllAccountsAsync(filter);
                return Ok(PaginationHelper.Paginate(accounts, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve accounts.", detail = ex.Message });
            }
        }

        [HttpGet("transactions")]
        public async Task<IActionResult> GetAllTransactions([FromQuery] TransactionFilterDto filter)
        {
            try
            {
                var transactions = await _adminService.GetAllTransactionsAsync(filter);
                return Ok(PaginationHelper.Paginate(transactions, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve transactions.", detail = ex.Message });
            }
        }

        [HttpGet("loans")]
        public async Task<IActionResult> GetAllLoans([FromQuery] LoanFilterDto filter)
        {
            try
            {
                var loans = await _adminService.GetAllLoansAsync(filter);
                return Ok(PaginationHelper.Paginate(loans, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve loans.", detail = ex.Message });
            }
        }

        [HttpGet("audit-logs")]
        public async Task<IActionResult> GetAuditLogs([FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            try
            {
                var logs = await _auditService.GetAuditLogsAsync();
                return Ok(PaginationHelper.Paginate(logs, page, pageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve audit logs.", detail = ex.Message });
            }
        }
    }
}
