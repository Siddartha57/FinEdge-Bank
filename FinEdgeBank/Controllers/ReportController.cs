using System.Security.Claims;
using FinEdgeBank.Helpers;
using FinEdgeBank.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinEdgeBank.Controllers
{
    [Route("api/reports")]
    [ApiController]
    public class ReportController : ControllerBase
    {
        private readonly IReportService _reportService;
        private readonly IPdfStatementService _pdfService;
        private readonly INotificationService _notificationService;

        public ReportController(IReportService reportService, IPdfStatementService pdfService, INotificationService notificationService)
        {
            _reportService = reportService;
            _pdfService = pdfService;
            _notificationService = notificationService;
        }

        private int GetUserId() =>
            int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? throw new UnauthorizedAccessException("User not authenticated."));

        [HttpGet("account-statement")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> GetAccountStatement(
            [FromQuery] int accountId,
            [FromQuery] string period = "last10",
            [FromQuery] DateTime? fromDate = null,
            [FromQuery] DateTime? toDate = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10)
        {
            try
            {
                var result = await _reportService.GetAccountStatementAsync(GetUserId(), accountId, period, fromDate, toDate, page, pageSize);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("download-statement")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> DownloadAccountStatement(
            [FromQuery] int accountId,
            [FromQuery] string period = "last10",
            [FromQuery] DateTime? fromDate = null,
            [FromQuery] DateTime? toDate = null)
        {
            try
            {
                var statementData = await _reportService.GetAccountStatementAsync(GetUserId(), accountId, period, fromDate, toDate, 1, 10000); 
                var pdfBytes = _pdfService.GenerateStatementPdf(statementData);
                return File(pdfBytes, "application/pdf", $"Statement_{statementData.AccountNumber}.pdf");
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpPost("email-statement")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> EmailAccountStatement(
            [FromQuery] int accountId,
            [FromQuery] string period = "last10",
            [FromQuery] DateTime? fromDate = null,
            [FromQuery] DateTime? toDate = null)
        {
            try
            {
                var statementData = await _reportService.GetAccountStatementAsync(GetUserId(), accountId, period, fromDate, toDate, 1, 10000);
                var pdfBytes = _pdfService.GenerateStatementPdf(statementData);

                if (string.IsNullOrEmpty(statementData.CustomerEmail))
                    return BadRequest(new { message = "Email address not found for the customer." });

                await _notificationService.SendBankStatementAsync(statementData.CustomerEmail, statementData.CustomerName ?? "Customer", statementData.AccountNumber ?? "", statementData.StatementPeriod ?? period, pdfBytes);

                return Ok(new { message = "Statement has been emailed successfully." });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
        }

        [HttpGet("transaction-summary")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> GetTransactionSummary([FromQuery] int accountId)
        {
            try
            {
                var result = await _reportService.GetTransactionSummaryAsync(GetUserId(), accountId);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpGet("account-transactions")]
        [Authorize(Roles = "Employee")]
        public async Task<IActionResult> GetAccountTransactionsReport(
            [FromQuery] int accountId,
            [FromQuery] string? transactionType = null,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10)
        {
            try
            {
                var result = await _reportService.GetAccountTransactionsReportAsync(accountId, transactionType, page, pageSize);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
        }

        [HttpGet("daily-transactions")]
        [Authorize(Roles = "Employee")]
        public async Task<IActionResult> GetDailyTransactionSummary([FromQuery] DateTime? date = null)
        {
            try
            {
                var result = await _reportService.GetDailyTransactionSummaryAsync(date);
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to generate report.", detail = ex.Message });
            }
        }


        [HttpGet("loan-disbursements")]
        [Authorize(Roles = "Employee")]
        public async Task<IActionResult> GetLoanDisbursementReport([FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            try
            {
                var result = await _reportService.GetLoanDisbursementReportAsync();
                return Ok(PaginationHelper.Paginate(result, page, pageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to generate report.", detail = ex.Message });
            }
        }

        [HttpGet("system-summary")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetSystemSummary()
        {
            try
            {
                var result = await _reportService.GetSystemSummaryAsync();
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to generate report.", detail = ex.Message });
            }
        }

        [HttpGet("transaction-overview")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetTransactionOverview()
        {
            try
            {
                var result = await _reportService.GetTransactionOverviewAsync();
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to generate report.", detail = ex.Message });
            }
        }

        [HttpGet("loan-system-report")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetLoanSystemReport()
        {
            try
            {
                var result = await _reportService.GetLoanSystemReportAsync();
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to generate report.", detail = ex.Message });
            }
        }

        [HttpGet("branch-activity")]
        [Authorize(Roles = "Admin")]
        public async Task<IActionResult> GetBranchActivityReport()
        {
            try
            {
                var result = await _reportService.GetBranchActivityReportAsync();
                return Ok(result);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to generate report.", detail = ex.Message });
            }
        }
    }
}
