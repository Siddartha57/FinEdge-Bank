using System.Security.Claims;
using FinEdgeBank.DTOs.Beneficiary;
using FinEdgeBank.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinEdgeBank.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Customer")]
    public class BeneficiaryController : ControllerBase
    {
        private readonly IBeneficiaryService _beneficiaryService;

        public BeneficiaryController(IBeneficiaryService beneficiaryService)
        {
            _beneficiaryService = beneficiaryService;
        }

        private int GetUserId() =>
            int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)
                ?? throw new UnauthorizedAccessException("User not authenticated."));

        [HttpPost("add")]
        public async Task<IActionResult> AddBeneficiary([FromBody] AddBeneficiaryDto dto)
        {
            try
            {
                var result = await _beneficiaryService.AddBeneficiaryAsync(GetUserId(), dto);
                return StatusCode(201, result);
            }
            catch (InvalidOperationException ex)
            {
                return Conflict(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while processing your request.", detail = ex.Message });
            }
        }

        [HttpGet("my-beneficiaries")]
        public async Task<IActionResult> GetBeneficiaries([FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            try
            {
                var beneficiaries = await _beneficiaryService.GetBeneficiariesAsync(GetUserId(), page, pageSize);
                return Ok(beneficiaries);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving beneficiaries.", detail = ex.Message });
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> DeleteBeneficiary(int id)
        {
            try
            {
                var message = await _beneficiaryService.DeleteBeneficiaryAsync(GetUserId(), id);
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
    }
}
