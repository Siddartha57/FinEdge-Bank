namespace FinEdgeBank.DTOs.Account
{
    public class AccountResponseDto
    {
        public int AccountId { get; set; }
        public string? AccountNumber { get; set; }
        public string? AccountType { get; set; }
        public decimal Balance { get; set; }
        public decimal AvailableBalance { get; set; }
        public decimal BlockedBalance { get; set; }
        public bool IsActive { get; set; }
        public bool IsCloseRequested { get; set; }
        public DateTime? CloseRequestedDate { get; set; }
        public string? NomineeDetails { get; set; }
        public string? BranchName { get; set; }
        public string? IFSCCode { get; set; }
        public DateTime CreatedAt { get; set; }
        public decimal InitialDeposit { get; set; }
    }
}
