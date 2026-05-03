namespace FinEdgeBank.Models
{
    public class Account
    {
        public int AccountId { get; set; }
        public string AccountNumber { get; set; }
        public string AccountType { get; set; }
        public decimal Balance { get; set; }
        public decimal AvailableBalance { get; set; }
        public decimal BlockedBalance { get; set; }
        public DateTime CreatedAt { get; set; }
        public bool IsActive { get; set; }
        public bool IsCloseRequested { get; set; }
        public DateTime? CloseRequestedDate { get; set; }
        public string? NomineeDetails { get; set; }
        public decimal InitialDeposit { get; set; }
        public int? FundingAccountId { get; set; }
        public int UserId { get; set; }
        public int BranchId { get; set; }
        public User User { get; set; }
        public Branch Branch { get; set; }
        public Account? FundingAccount { get; set; }
        public ICollection<Loan> Loans { get; set; }
        public ICollection<WithdrawalRequest> WithdrawalRequests { get; set; }
    }
}
