namespace FinEdgeBank.DTOs.Account
{
    public class PendingAccountDetailDto
    {
        // Account Info
        public int AccountId { get; set; }
        public string? AccountNumber { get; set; }
        public string? AccountType { get; set; }
        public decimal Balance { get; set; }
        public string? NomineeDetails { get; set; }
        public string? BranchName { get; set; }
        public string? IFSCCode { get; set; }
        public DateTime CreatedAt { get; set; }

        // Customer Info
        public int CustomerId { get; set; }
        public string? CustomerName { get; set; }
        public string? Email { get; set; }
        public string? PhoneNumber { get; set; }
        public string? Gender { get; set; }
        public DateTime DateOfBirth { get; set; }
        public int Age { get; set; }

        // KYC Details
        public string? PANNumber { get; set; }
        public string? AadhaarNumber { get; set; }

        // Address Details
        public string? Address { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public string? Pincode { get; set; }
        public string? Nationality { get; set; }

        // Account History
        public int TotalAccounts { get; set; }
        public int ActiveAccounts { get; set; }

        // Deposit Info
        public decimal InitialDeposit { get; set; }
        public string? FundingAccountNumber { get; set; }
        public string DepositType { get; set; } // "InternalTransfer" or "CashDeposit"
    }
}
