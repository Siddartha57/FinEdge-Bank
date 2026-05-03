using System.Security.Claims;
using FinEdgeBank.DTOs.Common;
using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.Helpers;
using FinEdgeBank.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinEdgeBank.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    public class TransactionController : ControllerBase
    {
        private readonly ITransactionService _transactionService;

        public TransactionController(ITransactionService transactionService)
        {
            _transactionService = transactionService;
        }

        private int GetUserId() =>
            int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? throw new UnauthorizedAccessException("User not authenticated."));

        // ───────────────────── CUSTOMER ENDPOINTS ─────────────────────

        [HttpPost("withdrawal-request")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> InitiateWithdrawal([FromBody] WithdrawalRequestDto dto)
        {
            try
            {
                var receipt = await _transactionService.InitiateWithdrawalAsync(GetUserId(), dto);
                return StatusCode(201, receipt);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(new { message = ex.Message });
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

        [HttpGet("my-withdrawal-requests")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> GetMyWithdrawalRequests([FromQuery] BaseFilterDto filter)
        {
            try
            {
                var requests = await _transactionService.GetMyWithdrawalRequestsAsync(GetUserId(), filter);
                return Ok(PaginationHelper.Paginate(requests, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving withdrawal requests.", detail = ex.Message });
            }
        }

        [HttpPost("self-transfer")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> SelfTransfer([FromBody] TransferDto dto)
        {
            try
            {
                var result = await _transactionService.SelfTransferAsync(GetUserId(), dto);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        [HttpPost("beneficiary-transfer")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> BeneficiaryTransfer([FromBody] TransferDto dto)
        {
            try
            {
                var result = await _transactionService.BeneficiaryTransferAsync(GetUserId(), dto);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        [HttpPost("account-transfer")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> AccountTransfer([FromBody] AccountTransferDto dto)
        {
            try
            {
                var result = await _transactionService.AccountTransferAsync(GetUserId(), dto);
                return Ok(result);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (UnauthorizedAccessException ex)
            {
                return Unauthorized(new { message = ex.Message });
            }
            catch (InvalidOperationException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        [HttpGet("history")]
        [Authorize(Roles = "Customer")]
        public async Task<IActionResult> GetTransactionHistory([FromQuery] TransactionFilterDto filter)
        {
            try
            {
                var transactions = await _transactionService.GetTransactionHistoryAsync(GetUserId(), filter);
                return Ok(PaginationHelper.Paginate(transactions, filter.Page, filter.PageSize));
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving transaction history.", detail = ex.Message });
            }
        }

        // ───────────────────── EMPLOYEE ENDPOINTS ─────────────────────

        [HttpGet("verify-token/{token}")]
        [Authorize(Roles = "Employee")]
        public async Task<IActionResult> VerifyWithdrawalToken(string token)
        {
            try
            {
                var receipt = await _transactionService.VerifyWithdrawalTokenAsync(token);
                return Ok(receipt);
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

        [HttpPost("disburse/{token}")]
        [Authorize(Roles = "Employee")]
        public async Task<IActionResult> DisburseWithdrawal(string token)
        {
            try
            {
                var result = await _transactionService.DisburseWithdrawalAsync(GetUserId(), token);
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

        [HttpPost("deposit")]
        [Authorize(Roles = "Employee")]
        public async Task<IActionResult> ProcessDeposit([FromBody] DepositRequestDto dto)
        {
            try
            {
                var result = await _transactionService.ProcessDepositAsync(GetUserId(), dto);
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
    }
}
