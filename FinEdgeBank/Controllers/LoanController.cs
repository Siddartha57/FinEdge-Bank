using System.Security.Claims;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.Helpers;
using FinEdgeBank.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinEdgeBank.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Customer")]
    public class LoanController : ControllerBase
    {
        private readonly ILoanService _loanService;

        public LoanController(ILoanService loanService)
        {
            _loanService = loanService;
        }

        private int GetUserId() =>
            int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? throw new UnauthorizedAccessException("User not authenticated."));

        [HttpGet("types")]
        [AllowAnonymous]
        public async Task<IActionResult> GetLoanTypes()
        {
            try
            {
                var loanTypes = await _loanService.GetLoanTypesAsync();
                return Ok(loanTypes);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve loan types.", detail = ex.Message });
            }
        }

        [HttpPost("apply")]
        public async Task<IActionResult> ApplyForLoan([FromBody] LoanApplyDto dto)
        {
            try
            {
                var result = await _loanService.ApplyForLoanAsync(GetUserId(), dto);
                return StatusCode(201, result);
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

        [HttpGet("my-loans")]
        public async Task<IActionResult> GetMyLoans([FromQuery] LoanFilterDto filter)
        {
            try
            {
                var loans = await _loanService.GetMyLoansAsync(GetUserId(), filter);
                return Ok(PaginationHelper.Paginate(loans, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve loans.", detail = ex.Message });
            }
        }

        [HttpGet("{id}/repayments")]
        public async Task<IActionResult> GetLoanRepayments(int id, [FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            try
            {
                var repayments = await _loanService.GetLoanRepaymentScheduleAsync(GetUserId(), id);
                return Ok(PaginationHelper.Paginate(repayments, page, pageSize));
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

        [HttpPost("{loanId}/pay-emi/{emiNumber}")]
        public async Task<IActionResult> PayEmi(int loanId, int emiNumber, [FromBody] PayEmiDto dto)
        {
            try
            {
                var result = await _loanService.PayEmiAsync(GetUserId(), loanId, emiNumber, dto.Password);
                return Ok(new { message = $"EMI #{emiNumber} paid successfully.", repayment = result });
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An unexpected error occurred while processing EMI payment.", detail = ex.Message });
            }
        }

        [HttpGet("{loanId}/summary")]
        public async Task<IActionResult> GetLoanSummary(int loanId)
        {
            try
            {
                var summary = await _loanService.GetLoanSummaryAsync(GetUserId(), loanId);
                return Ok(summary);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "Failed to retrieve loan summary.", detail = ex.Message });
            }
        }
    }
}
