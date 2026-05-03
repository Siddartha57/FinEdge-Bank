using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Beneficiary;
using FinEdgeBank.DTOs.Common;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.DTOs.Transaction;

namespace FinEdgeBank.DTOs.User
{
    public class CustomerComprehensiveDto : UserProfileDto
    {
        public List<AccountResponseDto> Accounts { get; set; } = new List<AccountResponseDto>();
        public List<LoanResponseDto> Loans { get; set; } = new List<LoanResponseDto>();
        public List<BeneficiaryResponseDto> Beneficiaries { get; set; } = new List<BeneficiaryResponseDto>();
        public PaginatedResponseDto<TransactionResponseDto>? Transactions { get; set; }
    }
}
