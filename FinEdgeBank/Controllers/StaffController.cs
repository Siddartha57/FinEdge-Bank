using Asp.Versioning;
using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinEdgeBank.Controllers
{
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/[controller]")]
    // Kept the legacy route for backward compatibility with frontend, but added versioning support
    [Route("api/[controller]")]
    [ApiController]
    [Authorize(Roles = "Admin,Employee")]
    public class StaffController : ControllerBase
    {
        private readonly IAdminService _adminService;

        public StaffController(IAdminService adminService)
        {
            _adminService = adminService;
        }

        [HttpGet("customer-overview/{searchTerm}")]
        public async Task<IActionResult> GetCustomerOverview(string searchTerm, [FromQuery] TransactionFilterDto filter)
        {
            try
            {
                var overview = await _adminService.SearchCustomerOverviewAsync(searchTerm, filter);
                return Ok(overview);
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
                return StatusCode(500, new { message = "An error occurred while retrieving the customer overview.", detail = ex.Message });
            }
        }
    }
}
