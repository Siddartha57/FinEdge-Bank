using System.Security.Claims;
using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.Helpers;
using FinEdgeBank.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinEdgeBank.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Employee")]
    public class EmployeeController : ControllerBase
    {
        private readonly IEmployeeService _employeeService;
        private readonly IReportService _reportService;
        private readonly IPdfStatementService _pdfStatementService;

        public EmployeeController(IEmployeeService employeeService, IReportService reportService, IPdfStatementService pdfStatementService)
        {
            _employeeService = employeeService;
            _reportService = reportService;
            _pdfStatementService = pdfStatementService;
        }

        private int GetUserId() =>
            int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? throw new UnauthorizedAccessException("User not authenticated."));

        // ───────────────────── ACCOUNT OPERATIONS ─────────────────────

        [HttpGet("accounts/pending")]
        public async Task<IActionResult> GetPendingAccounts([FromQuery] AccountFilterDto filter)
        {
            try
            {
                var accounts = await _employeeService.GetPendingAccountsAsync(filter);
                return Ok(PaginationHelper.Paginate(accounts, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve pending accounts.", detail = ex.Message });
            }
        }

        [HttpPut("account/{id}/approve")]
        public async Task<IActionResult> ApproveAccount(int id)
        {
            try
            {
                var message = await _employeeService.ApproveAccountAsync(id, GetUserId());
                return Ok(new { message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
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

        [HttpPut("account/{id}/reject")]
        public async Task<IActionResult> RejectAccount(int id)
        {
            try
            {
                var message = await _employeeService.RejectAccountAsync(id, GetUserId());
                return Ok(new { message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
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

        [HttpGet("accounts/closure-requests")]
        public async Task<IActionResult> GetClosureRequests([FromQuery] AccountFilterDto filter)
        {
            try
            {
                var accounts = await _employeeService.GetClosureRequestsAsync(filter);
                return Ok(PaginationHelper.Paginate(accounts, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve closure requests.", detail = ex.Message });
            }
        }

        [HttpPut("account/{id}/close")]
        public async Task<IActionResult> ProcessAccountClosure(int id)
        {
            try
            {
                var message = await _employeeService.ProcessAccountClosureAsync(id, GetUserId());
                return Ok(new { message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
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

        [HttpGet("loans/pending")]
        public async Task<IActionResult> GetPendingLoans([FromQuery] LoanFilterDto filter)
        {
            try
            {
                var loans = await _employeeService.GetPendingLoansAsync(filter);
                return Ok(PaginationHelper.Paginate(loans, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve pending loans.", detail = ex.Message });
            }
        }

        [HttpPost("loan/approve")]
        public async Task<IActionResult> ApproveLoan([FromBody] LoanApprovalDto dto)
        {
            try
            {
                var message = await _employeeService.ApproveLoanAsync(GetUserId(), dto);
                return Ok(new { message });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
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

        [HttpPost("loan/{id}/disburse")]
        public async Task<IActionResult> DisburseLoan(int id)
        {
            try
            {
                var result = await _employeeService.DisburseLoanAsync(GetUserId(), id);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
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

        [HttpGet("loans/all")]
        public async Task<IActionResult> GetAllLoans([FromQuery] LoanFilterDto filter)
        {
            try
            {
                var loans = await _employeeService.GetAllLoansAsync(filter);
                return Ok(PaginationHelper.Paginate(loans, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve loans.", detail = ex.Message });
            }
        }

        [HttpGet("loan/{id}/detail")]
        public async Task<IActionResult> GetLoanDetail(int id)
        {
            try
            {
                var detail = await _employeeService.GetLoanDetailAsync(id);
                return Ok(detail);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve loan detail.", detail = ex.Message });
            }
        }

        [HttpGet("customer/{customerId}/loans")]
        public async Task<IActionResult> GetCustomerLoans(int customerId, [FromQuery] LoanFilterDto filter)
        {
            try
            {
                var loans = await _employeeService.GetCustomerLoansAsync(customerId, filter);
                return Ok(PaginationHelper.Paginate(loans, filter.Page, filter.PageSize));
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve customer loans.", detail = ex.Message });
            }
        }

        [HttpGet("loan/{loanId}/financial-summary")]
        public async Task<IActionResult> GetFinancialSummary(int loanId)
        {
            try
            {
                var summary = await _employeeService.GetCustomerFinancialSummaryAsync(loanId);
                return Ok(summary);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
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

        // ───────────────────── FINANCIAL PERFORMANCE REPORT ─────────────────────

        [HttpGet("reports/financial-performance")]
        public async Task<IActionResult> GetFinancialPerformanceReportPdf()
        {
            try
            {
                int empUserId = GetUserId();
                var empNameClaim = User.FindFirstValue(ClaimTypes.Name) ?? $"Employee #{empUserId}";

                var reportData = await _reportService.GetFinancialPerformanceReportDataAsync(empNameClaim);
                var pdfBytes = _pdfStatementService.GenerateFinancialPerformanceReportPdf(reportData);

                string fileName = $"Financial_Performance_Report_{DateTimeHelper.Now:yyyyMMdd_HHmm}.pdf";
                return File(pdfBytes, "application/pdf", fileName);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to generate financial performance report.", detail = ex.Message });
            }
        }
    }
}
