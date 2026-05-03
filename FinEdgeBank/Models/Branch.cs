namespace FinEdgeBank.Models
{
    public class Branch
    {
        public int BranchId { get; set; }
        public string? BranchRefId { get; set; }
        public string BranchName { get; set; }
        public string IFSCCode { get; set; }
        public string Address { get; set; }
        public string? BranchPhone { get; set; }
        public string? BranchEmail { get; set; }
        public string? ManagerName { get; set; }
        public string? City { get; set; }
        public string? State { get; set; }
        public int BankId { get; set; }
        public Bank Bank { get; set; }
        public ICollection<Account> Accounts { get; set; }
        public ICollection<Beneficiary> Beneficiaries { get; set; }
    }
}

