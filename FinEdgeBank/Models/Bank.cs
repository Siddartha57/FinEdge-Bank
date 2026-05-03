namespace FinEdgeBank.Models
{
    public class Bank
    {
        public int BankId { get; set; }
        public string? BankRefId { get; set; }
        public string BankName { get; set; }
        public string? BankCode { get; set; }
        public string? HeadquartersCity { get; set; }
        public string? Website { get; set; }
        public string? LogoUrl { get; set; }
        public ICollection<Branch> Branches { get; set; }
    }
}
