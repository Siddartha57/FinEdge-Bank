namespace FinEdgeBank.Models
{
    public class Beneficiary
    {
        public int BeneficiaryId { get; set; }
        public string? BeneficiaryRefId { get; set; }
        public string BeneficiaryName { get; set; }
        public string AccountNumber { get; set; }
        public string BankName { get; set; }
        public string BranchName { get; set; }
        public string IFSCCode { get; set; }
        public DateTime AddedAt { get; set; }
        public int UserId { get; set; }
        public User User { get; set; }
    }
}
