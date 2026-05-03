using AutoMapper;
using FinEdgeBank.DTOs.Account;
using FinEdgeBank.DTOs.Audit;
using FinEdgeBank.DTOs.Auth;
using FinEdgeBank.DTOs.Bank;
using FinEdgeBank.DTOs.Beneficiary;
using FinEdgeBank.DTOs.Loan;
using FinEdgeBank.DTOs.Transaction;
using FinEdgeBank.DTOs.User;
using FinEdgeBank.DTOs.Feedback;
using FinEdgeBank.Models;

namespace FinEdgeBank.MappingProfiles
{
    public class AutoMapperProfile : Profile
    {
        public AutoMapperProfile()
        {
            CreateMap<RegisterRequestDto, User>()
                .ForMember(dest => dest.UserId, opt => opt.Ignore())
                .ForMember(dest => dest.PasswordHash, opt => opt.Ignore())
                .ForMember(dest => dest.RoleId, opt => opt.Ignore())
                .ForMember(dest => dest.IsActive, opt => opt.Ignore())
                .ForMember(dest => dest.CreatedAt, opt => opt.Ignore())
                .ForMember(dest => dest.UpdatedAt, opt => opt.Ignore())
                .ForMember(dest => dest.ProfileImageUrl, opt => opt.Ignore())
                .ForMember(dest => dest.LastLoginAt, opt => opt.Ignore())
                .ForMember(dest => dest.Role, opt => opt.Ignore())
                .ForMember(dest => dest.CustomerDetail, opt => opt.Ignore())
                .ForMember(dest => dest.Accounts, opt => opt.Ignore())
                .ForMember(dest => dest.Loans, opt => opt.Ignore())
                .ForMember(dest => dest.Beneficiaries, opt => opt.Ignore())
                .ForMember(dest => dest.AuditLogs, opt => opt.Ignore())
                .ForMember(dest => dest.DateOfBirth, opt => opt.MapFrom(src => src.DateOfBirth.ToDateTime(TimeOnly.MinValue)));

            CreateMap<RegisterRequestDto, CustomerDetail>()
                .ForMember(dest => dest.CustomerId, opt => opt.Ignore())
                .ForMember(dest => dest.User, opt => opt.Ignore());

            CreateMap<User, UserProfileDto>()
                .ForMember(dest => dest.Role, opt => opt.MapFrom(src => src.Role.RoleName))
                .ForMember(dest => dest.CustomerDetail, opt => opt.MapFrom(src => src.CustomerDetail));

            CreateMap<User, CustomerComprehensiveDto>()
                .IncludeBase<User, UserProfileDto>()
                .ForMember(dest => dest.Accounts, opt => opt.MapFrom(src => src.Accounts))
                .ForMember(dest => dest.Loans, opt => opt.MapFrom(src => src.Loans))
                .ForMember(dest => dest.Beneficiaries, opt => opt.MapFrom(src => src.Beneficiaries))
                .ForMember(dest => dest.Transactions, opt => opt.Ignore());

            CreateMap<User, UserListDto>()
                .ForMember(dest => dest.FullName, opt => opt.MapFrom(src => src.FirstName + " " + src.LastName))
                .ForMember(dest => dest.Role, opt => opt.MapFrom(src => src.Role.RoleName));

            CreateMap<UpdateProfileDto, User>()
                .ForMember(dest => dest.UserId, opt => opt.Ignore())
                .ForMember(dest => dest.Email, opt => opt.Ignore())
                .ForMember(dest => dest.PasswordHash, opt => opt.Ignore())
                .ForMember(dest => dest.RoleId, opt => opt.Ignore())
                .ForMember(dest => dest.IsActive, opt => opt.Ignore())
                .ForMember(dest => dest.CreatedAt, opt => opt.Ignore())
                .ForMember(dest => dest.UpdatedAt, opt => opt.Ignore())
                .ForMember(dest => dest.ProfileImageUrl, opt => opt.Ignore())
                .ForMember(dest => dest.LastLoginAt, opt => opt.Ignore())
                .ForMember(dest => dest.Role, opt => opt.Ignore())
                .ForMember(dest => dest.CustomerDetail, opt => opt.Ignore())
                .ForMember(dest => dest.Accounts, opt => opt.Ignore())
                .ForMember(dest => dest.Loans, opt => opt.Ignore())
                .ForMember(dest => dest.Beneficiaries, opt => opt.Ignore())
                .ForMember(dest => dest.AuditLogs, opt => opt.Ignore());

            CreateMap<CustomerDetail, CustomerDetailDto>();

            CreateMap<CreateEmployeeDto, User>()
                .ForMember(dest => dest.UserId, opt => opt.Ignore())
                .ForMember(dest => dest.PasswordHash, opt => opt.Ignore())
                .ForMember(dest => dest.RoleId, opt => opt.Ignore())
                .ForMember(dest => dest.IsActive, opt => opt.Ignore())
                .ForMember(dest => dest.CreatedAt, opt => opt.Ignore())
                .ForMember(dest => dest.UpdatedAt, opt => opt.Ignore())
                .ForMember(dest => dest.ProfileImageUrl, opt => opt.Ignore())
                .ForMember(dest => dest.LastLoginAt, opt => opt.Ignore())
                .ForMember(dest => dest.Role, opt => opt.Ignore())
                .ForMember(dest => dest.CustomerDetail, opt => opt.Ignore())
                .ForMember(dest => dest.Accounts, opt => opt.Ignore())
                .ForMember(dest => dest.Loans, opt => opt.Ignore())
                .ForMember(dest => dest.Beneficiaries, opt => opt.Ignore())
                .ForMember(dest => dest.AuditLogs, opt => opt.Ignore());

            CreateMap<Account, AccountResponseDto>()
                .ForMember(dest => dest.BranchName, opt => opt.MapFrom(src => src.Branch.BranchName))
                .ForMember(dest => dest.IFSCCode, opt => opt.MapFrom(src => src.Branch.IFSCCode));

            CreateMap<Account, AccountSummaryDto>();

            CreateMap<WithdrawalRequest, WithdrawalReceiptDto>()
                .ForMember(dest => dest.AccountNumber, opt => opt.MapFrom(src => src.Account != null ? src.Account.AccountNumber : null));

            CreateMap<Transaction, TransactionResponseDto>()
                .ForMember(dest => dest.FromAccountNumber, opt => opt.MapFrom(src => src.FromAccount.AccountNumber))
                .ForMember(dest => dest.ToAccountNumber, opt => opt.MapFrom(src => src.ToAccount != null ? src.ToAccount.AccountNumber : null))
                .ForMember(dest => dest.BeneficiaryName, opt => opt.MapFrom(src => src.Beneficiary != null ? src.Beneficiary.BeneficiaryName : null));

            CreateMap<AddBeneficiaryDto, Beneficiary>()
                .ForMember(dest => dest.BeneficiaryId, opt => opt.Ignore())
                .ForMember(dest => dest.AddedAt, opt => opt.Ignore())
                .ForMember(dest => dest.UserId, opt => opt.Ignore())
                .ForMember(dest => dest.User, opt => opt.Ignore());

            CreateMap<Beneficiary, BeneficiaryResponseDto>();

            CreateMap<LoanApplyDto, Loan>()
                .ForMember(dest => dest.LoanId, opt => opt.Ignore())
                .ForMember(dest => dest.InterestRate, opt => opt.Ignore())
                .ForMember(dest => dest.AppliedDate, opt => opt.Ignore())
                .ForMember(dest => dest.Status, opt => opt.Ignore())
                .ForMember(dest => dest.ApprovedDate, opt => opt.Ignore())
                .ForMember(dest => dest.DisbursedDate, opt => opt.Ignore())
                .ForMember(dest => dest.RejectionReason, opt => opt.Ignore())
                .ForMember(dest => dest.UserId, opt => opt.Ignore())
                .ForMember(dest => dest.User, opt => opt.Ignore())
                .ForMember(dest => dest.Account, opt => opt.Ignore())
                .ForMember(dest => dest.LoanType, opt => opt.Ignore())
                .ForMember(dest => dest.LoanRepayments, opt => opt.Ignore());

            CreateMap<Loan, LoanResponseDto>()
                .ForMember(dest => dest.LoanTypeName, opt => opt.MapFrom(src => src.LoanType.LoanName))
                .ForMember(dest => dest.AccountNumber, opt => opt.MapFrom(src => src.Account.AccountNumber))
                .ForMember(dest => dest.EMI, opt => opt.Ignore());

            CreateMap<LoanType, LoanTypeDto>();

            CreateMap<LoanRepayment, LoanRepaymentDto>();

            CreateMap<Bank, BankDto>();

            CreateMap<Branch, BranchDto>()
                .ForMember(dest => dest.BankName, opt => opt.MapFrom(src => src.Bank.BankName));

            CreateMap<AuditLog, AuditLogDto>()
                .ForMember(dest => dest.UserFullName, opt => opt.MapFrom(src => src.User.FirstName + " " + src.User.LastName));

            CreateMap<Feedback, FeedbackResponseDto>()
                .ForMember(dest => dest.CustomerName, opt => opt.MapFrom(src => src.User.FirstName + " " + src.User.LastName));
        }
    }
}
