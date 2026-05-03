using Asp.Versioning;
using FinEdgeBank.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace FinEdgeBank.Controllers
{
    [ApiVersion("1.0")]
    [Route("api/v{version:apiVersion}/[controller]")]
    [Route("api/[controller]")]
    [ApiController]
    public class SystemController : ControllerBase
    {
        private readonly IReferenceResolverService _resolverService;

        public SystemController(IReferenceResolverService resolverService)
        {
            _resolverService = resolverService;
        }

        [HttpGet("resolve/{referenceId}")]
        [Authorize] // Any authenticated user can resolve an ID
        public async Task<IActionResult> ResolveReference(string referenceId)
        {
            try
            {
                var resolution = await _resolverService.ResolveReferenceIdAsync(referenceId);
                return Ok(resolution);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (ArgumentException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while resolving the reference ID.", detail = ex.Message });
            }
        }
    }
}
