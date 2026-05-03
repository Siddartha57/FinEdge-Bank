using FinEdgeBank.Data;
using FinEdgeBank.DTOs.Bank;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using FinEdgeBank.Helpers;

namespace FinEdgeBank.Controllers
{
    [Route("api/[controller]")]
    [ApiController]
    [Authorize]
    public class BankBranchController : ControllerBase
    {
        private readonly AppDbContext _context;

        public BankBranchController(AppDbContext context)
        {
            _context = context;
        }

        [HttpGet("banks")]
        public async Task<IActionResult> GetAllBanks([FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            try
            {
                var banks = await _context.Banks
                    .Select(b => new BankDto
                    {
                        BankId = b.BankId,
                        BankName = b.BankName,
                        BankCode = b.BankCode,
                        HeadquartersCity = b.HeadquartersCity,
                        Website = b.Website,
                        LogoUrl = b.LogoUrl
                    })
                    .OrderBy(b => b.BankName)
                    .ToListAsync();

                var paginatedBanks = PaginationHelper.Paginate(banks, page, pageSize);

                return Ok(paginatedBanks);
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving banks.", detail = ex.Message });
            }
        }

        [HttpGet("banks/{bankId}/branches")]
        public async Task<IActionResult> GetBranchesByBank(int bankId, [FromQuery] int page = 1, [FromQuery] int pageSize = 10)
        {
            try
            {
                var bank = await _context.Banks.FindAsync(bankId);
                if (bank == null)
                    return NotFound(new { message = "Bank not found." });

                var branches = await _context.Branches
                    .Where(br => br.BankId == bankId)
                    .Select(br => new BranchDto
                    {
                        BranchId = br.BranchId,
                        BranchName = br.BranchName,
                        IFSCCode = br.IFSCCode,
                        Address = br.Address,
                        BranchPhone = br.BranchPhone,
                        BranchEmail = br.BranchEmail,
                        ManagerName = br.ManagerName,
                        City = br.City,
                        State = br.State,
                        BankName = bank.BankName
                    })
                    .OrderBy(br => br.BranchName)
                    .ToListAsync();

                var paginatedBranches = PaginationHelper.Paginate(branches, page, pageSize);

                return Ok(paginatedBranches);
            }
            catch (KeyNotFoundException ex)
            {
                return NotFound(new { message = ex.Message });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving branches.", detail = ex.Message });
            }
        }

        [HttpGet("branches/{branchId}/ifsc")]
        public async Task<IActionResult> GetBranchIFSC(int branchId)
        {
            try
            {
                var branch = await _context.Branches
                    .Include(br => br.Bank)
                    .FirstOrDefaultAsync(br => br.BranchId == branchId);

                if (branch == null)
                    return NotFound(new { message = "Branch not found." });

                return Ok(new
                {
                    branch.BranchId,
                    branch.BranchName,
                    branch.IFSCCode,
                    branch.Address,
                    branch.BranchPhone,
                    branch.BranchEmail,
                    branch.ManagerName,
                    branch.City,
                    branch.State,
                    BankName = branch.Bank.BankName
                });
            }
            catch (Exception ex)
            {
                return StatusCode(500, new { message = "An error occurred while retrieving branch details.", detail = ex.Message });
            }
        }
    }
}
