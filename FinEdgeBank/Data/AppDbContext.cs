using FinEdgeBank.Models;
using Microsoft.EntityFrameworkCore;
namespace FinEdgeBank.Data
{
    public class AppDbContext:DbContext
    {
        public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
        {
        }
        public DbSet<User> Users { get; set; }
        public DbSet<Role> Roles { get; set; }
        public DbSet<CustomerDetail> CustomerDetails { get; set; }
        public DbSet<Bank> Banks { get; set; }
        public DbSet<Branch> Branches { get; set; }
        public DbSet<Account> Accounts { get; set; }
        public DbSet<LoanType> LoanTypes { get; set; }
        public DbSet<Loan> Loans { get; set; }
        public DbSet<LoanRepayment> LoanRepayments { get; set; }
        public DbSet<Beneficiary> Beneficiaries { get; set; }
        public DbSet<Transaction> Transactions { get; set; }
        public DbSet<WithdrawalRequest> WithdrawalRequests { get; set; }
        public DbSet<AuditLog> AuditLogs { get; set; }
        public DbSet<TokenBlacklist> TokenBlacklists { get; set; }
        public DbSet<Feedback> Feedbacks { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);

            ConfigureUser(modelBuilder);
            ConfigureRole(modelBuilder);
            ConfigureCustomerDetail(modelBuilder);
            ConfigureBank(modelBuilder);
            ConfigureBranch(modelBuilder);
            ConfigureAccount(modelBuilder);
            ConfigureLoanType(modelBuilder);
            ConfigureLoan(modelBuilder);
            ConfigureLoanRepayment(modelBuilder);
            ConfigureBeneficiary(modelBuilder);
            ConfigureTransaction(modelBuilder);
            ConfigureWithdrawalRequest(modelBuilder);
            ConfigureAuditLog(modelBuilder);
            ConfigureFeedback(modelBuilder);
        }
        private void ConfigureUser(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<User>(entity =>
            {
                entity.HasKey(u => u.UserId);

                entity.Property(u => u.CustomerRefId)
                      .HasMaxLength(20);

                entity.HasIndex(u => u.CustomerRefId)
                      .IsUnique()
                      .HasFilter("[CustomerRefId] IS NOT NULL");

                entity.Property(u => u.FirstName)
                      .IsRequired()
                      .HasMaxLength(100);

                entity.Property(u => u.LastName)
                      .IsRequired()
                      .HasMaxLength(100);

                entity.Property(u => u.Email)
                      .IsRequired()
                      .HasMaxLength(150);

                entity.HasIndex(u => u.Email)
                      .IsUnique();

                entity.Property(u => u.PasswordHash)
                      .IsRequired();

                entity.Property(u => u.PhoneNumber)
                      .HasMaxLength(15);

                entity.Property(u => u.Gender)
                      .HasMaxLength(10);

                entity.Property(u => u.IsActive)
                      .HasDefaultValue(true);

                entity.Property(u => u.CreatedAt)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.HasOne(u => u.Role)
                      .WithMany(r => r.Users)
                      .HasForeignKey(u => u.RoleId)
                      .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(u => u.CustomerDetail)
                      .WithOne(cd => cd.User)
                      .HasForeignKey<CustomerDetail>(cd => cd.CustomerId)
                      .OnDelete(DeleteBehavior.Cascade);
            });
        }
        private void ConfigureRole(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Role>(entity =>
            {
                entity.HasKey(r => r.RoleId);

                entity.Property(r => r.RoleName)
                      .IsRequired()
                      .HasMaxLength(50);

                entity.HasIndex(r => r.RoleName)
                      .IsUnique();
            });
        }
        private void ConfigureCustomerDetail(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<CustomerDetail>(entity =>
            {
                entity.HasKey(cd => cd.CustomerId);

                entity.Property(cd => cd.PANNumber)
                      .IsRequired()
                      .HasMaxLength(20);

                entity.Property(cd => cd.AadhaarNumber)
                      .IsRequired()
                      .HasMaxLength(20);

                entity.HasIndex(cd => cd.PANNumber)
                      .IsUnique();

                entity.HasIndex(cd => cd.AadhaarNumber)
                      .IsUnique();
            });
        }
        private void ConfigureBank(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Bank>(entity =>
            {
                entity.HasKey(b => b.BankId);

                entity.Property(b => b.BankRefId)
                      .HasMaxLength(10);

                entity.HasIndex(b => b.BankRefId)
                      .IsUnique()
                      .HasFilter("[BankRefId] IS NOT NULL");

                entity.Property(b => b.BankName)
                      .IsRequired()
                      .HasMaxLength(150);

                entity.HasIndex(b => b.BankName)
                      .IsUnique();

                entity.HasMany(b => b.Branches)
                      .WithOne(br => br.Bank)
                      .HasForeignKey(br => br.BankId)
                      .OnDelete(DeleteBehavior.Restrict);
            });
        }
        private void ConfigureBranch(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Branch>(entity =>
            {
                entity.HasKey(br => br.BranchId);

                entity.Property(br => br.BranchRefId)
                      .HasMaxLength(10);

                entity.HasIndex(br => br.BranchRefId)
                      .IsUnique()
                      .HasFilter("[BranchRefId] IS NOT NULL");

                entity.Property(br => br.BranchName)
                      .IsRequired()
                      .HasMaxLength(150);

                entity.Property(br => br.IFSCCode)
                      .IsRequired()
                      .HasMaxLength(20);

                entity.Property(br => br.Address)
                      .IsRequired()
                      .HasMaxLength(250);

                entity.HasIndex(br => br.IFSCCode)
                      .IsUnique();
            });
        }
        private void ConfigureAccount(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Account>(entity =>
            {
                entity.HasKey(a => a.AccountId);

                entity.Property(a => a.AccountNumber)
                      .IsRequired()
                      .HasMaxLength(20);

                entity.HasIndex(a => a.AccountNumber)
                      .IsUnique();

                entity.Property(a => a.AccountType)
                      .IsRequired()
                      .HasMaxLength(50);

                entity.Property(a => a.Balance)
                      .HasPrecision(18, 2)
                      .IsRequired();

                entity.Property(a => a.AvailableBalance)
                      .HasPrecision(18, 2)
                      .HasDefaultValue(0m);

                entity.Property(a => a.BlockedBalance)
                      .HasPrecision(18, 2)
                      .HasDefaultValue(0m);

                entity.Property(a => a.CreatedAt)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.Property(a => a.IsActive)
                      .HasDefaultValue(true);

                entity.Property(a => a.IsCloseRequested)
                      .HasDefaultValue(false);

                entity.HasOne(a => a.User)
                      .WithMany(u => u.Accounts)
                      .HasForeignKey(a => a.UserId)
                      .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(a => a.Branch)
                      .WithMany(b => b.Accounts)
                      .HasForeignKey(a => a.BranchId)
                      .OnDelete(DeleteBehavior.Restrict);

                entity.Property(a => a.InitialDeposit)
                      .HasPrecision(18, 2)
                      .HasDefaultValue(0m);

                entity.HasOne(a => a.FundingAccount)
                      .WithMany()
                      .HasForeignKey(a => a.FundingAccountId)
                      .OnDelete(DeleteBehavior.Restrict)
                      .IsRequired(false);
            });
        }
        private void ConfigureLoanType(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<LoanType>(entity =>
            {
                entity.HasKey(lt => lt.LoanTypeId);

                entity.Property(lt => lt.LoanTypeCode)
                      .HasMaxLength(10);

                entity.HasIndex(lt => lt.LoanTypeCode)
                      .IsUnique()
                      .HasFilter("[LoanTypeCode] IS NOT NULL");

                entity.Property(lt => lt.LoanName)
                      .IsRequired()
                      .HasMaxLength(100);

                entity.HasIndex(lt => lt.LoanName)
                      .IsUnique();

                entity.Property(lt => lt.InterestRate)
                      .HasPrecision(5, 2)
                      .IsRequired();

                entity.Property(lt => lt.MaxTenureMonths)
                      .IsRequired();

                entity.Property(lt => lt.MinLoanAmount)
                      .HasPrecision(18, 2);

                entity.Property(lt => lt.MaxLoanAmount)
                      .HasPrecision(18, 2);
            });
        }
        private void ConfigureLoan(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Loan>(entity =>
            {
                entity.HasKey(l => l.LoanId);

                entity.Property(l => l.LoanRefId)
                      .HasMaxLength(20);

                entity.HasIndex(l => l.LoanRefId)
                      .IsUnique()
                      .HasFilter("[LoanRefId] IS NOT NULL");

                entity.Property(l => l.LoanAmount)
                      .HasPrecision(18, 2)
                      .IsRequired();

                entity.Property(l => l.InterestRate)
                      .HasPrecision(5, 2)
                      .IsRequired();

                entity.Property(l => l.TenureMonths)
                      .IsRequired();

                entity.Property(l => l.Status)
                      .IsRequired()
                      .HasMaxLength(50);

                entity.Property(l => l.AppliedDate)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.HasOne(l => l.User)
                      .WithMany(u => u.Loans)
                      .HasForeignKey(l => l.UserId)
                      .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(l => l.Account)
                      .WithMany(a => a.Loans)
                      .HasForeignKey(l => l.AccountId)
                      .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(l => l.LoanType)
                      .WithMany(lt => lt.Loans)
                      .HasForeignKey(l => l.LoanTypeId)
                      .OnDelete(DeleteBehavior.Restrict);
            });
        }
        private void ConfigureLoanRepayment(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<LoanRepayment>(entity =>
            {
                entity.HasKey(lr => lr.LoanRepaymentId);

                entity.Property(lr => lr.RepaymentRefId)
                      .HasMaxLength(20);

                entity.HasIndex(lr => lr.RepaymentRefId)
                      .IsUnique()
                      .HasFilter("[RepaymentRefId] IS NOT NULL");

                entity.Property(lr => lr.AmountPaid)
                      .HasPrecision(18, 2)
                      .IsRequired();

                entity.Property(lr => lr.EMI_Number)
                      .IsRequired();

                entity.Property(lr => lr.IsPaid)
                      .HasDefaultValue(false);

                entity.Property(lr => lr.PaymentDate)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.HasOne(lr => lr.Loan)
                      .WithMany(l => l.LoanRepayments)
                      .HasForeignKey(lr => lr.LoanId)
                      .OnDelete(DeleteBehavior.Cascade);
            });
        }
        private void ConfigureBeneficiary(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Beneficiary>(entity =>
            {
                entity.HasKey(b => b.BeneficiaryId);

                entity.Property(b => b.BeneficiaryRefId)
                      .HasMaxLength(20);

                entity.HasIndex(b => b.BeneficiaryRefId)
                      .IsUnique()
                      .HasFilter("[BeneficiaryRefId] IS NOT NULL");

                entity.Property(b => b.BeneficiaryName)
                      .IsRequired()
                      .HasMaxLength(150);

                entity.Property(b => b.AccountNumber)
                      .IsRequired()
                      .HasMaxLength(20);

                entity.Property(b => b.BankName)
                      .IsRequired()
                      .HasMaxLength(150);

                entity.Property(b => b.BranchName)
                      .IsRequired()
                      .HasMaxLength(150);

                entity.Property(b => b.IFSCCode)
                      .IsRequired()
                      .HasMaxLength(20);

                entity.Property(b => b.AddedAt)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.HasOne(b => b.User)
                      .WithMany(u => u.Beneficiaries)
                      .HasForeignKey(b => b.UserId)
                      .OnDelete(DeleteBehavior.Cascade);
            });
        }
        private void ConfigureTransaction(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Transaction>(entity =>
            {
                entity.HasKey(t => t.TransactionId);

                entity.Property(t => t.TransactionRefId)
                      .HasMaxLength(20);

                entity.HasIndex(t => t.TransactionRefId)
                      .IsUnique()
                      .HasFilter("[TransactionRefId] IS NOT NULL");

                entity.Property(t => t.Amount)
                      .HasPrecision(18, 2)
                      .IsRequired();

                entity.Property(t => t.TransactionType)
                      .IsRequired()
                      .HasMaxLength(50);

                entity.Property(t => t.Status)
                      .IsRequired()
                      .HasMaxLength(50);

                entity.Property(t => t.TransactionDate)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.Property(t => t.Remarks)
                      .HasMaxLength(250);

                entity.Property(t => t.ReferenceToken)
                      .HasMaxLength(20);

                entity.HasOne(t => t.FromAccount)
                      .WithMany()
                      .HasForeignKey(t => t.FromAccountId)
                      .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(t => t.ToAccount)
                      .WithMany()
                      .HasForeignKey(t => t.ToAccountId)
                      .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(t => t.Beneficiary)
                      .WithMany()
                      .HasForeignKey(t => t.BeneficiaryId)
                      .OnDelete(DeleteBehavior.SetNull);
            });
        }
        private void ConfigureWithdrawalRequest(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<WithdrawalRequest>(entity =>
            {
                entity.HasKey(wr => wr.WithdrawalRequestId);

                entity.Property(wr => wr.Token)
                      .IsRequired()
                      .HasMaxLength(20);

                entity.HasIndex(wr => wr.Token)
                      .IsUnique();

                entity.Property(wr => wr.Amount)
                      .HasPrecision(18, 2)
                      .IsRequired();

                entity.Property(wr => wr.Status)
                      .IsRequired()
                      .HasMaxLength(20);

                entity.Property(wr => wr.RequestedAt)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.HasOne(wr => wr.Account)
                      .WithMany(a => a.WithdrawalRequests)
                      .HasForeignKey(wr => wr.AccountId)
                      .OnDelete(DeleteBehavior.Restrict);

                entity.HasOne(wr => wr.ProcessedByUser)
                      .WithMany()
                      .HasForeignKey(wr => wr.ProcessedByUserId)
                      .OnDelete(DeleteBehavior.SetNull);
            });
        }
        private void ConfigureAuditLog(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<AuditLog>(entity =>
            {
                entity.HasKey(a => a.AuditLogId);

                entity.Property(a => a.AuditRefId)
                      .HasMaxLength(20);

                entity.HasIndex(a => a.AuditRefId)
                      .IsUnique()
                      .HasFilter("[AuditRefId] IS NOT NULL");

                entity.Property(a => a.Action)
                      .IsRequired()
                      .HasMaxLength(100);

                entity.Property(a => a.EntityName)
                      .IsRequired()
                      .HasMaxLength(100);

                entity.Property(a => a.Timestamp)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.Property(a => a.Description)
                      .HasMaxLength(500);

                entity.HasOne(a => a.User)
                      .WithMany(u => u.AuditLogs)
                      .HasForeignKey(a => a.UserId)
                      .OnDelete(DeleteBehavior.Cascade);
            });
        }
        private void ConfigureFeedback(ModelBuilder modelBuilder)
        {
            modelBuilder.Entity<Feedback>(entity =>
            {
                entity.HasKey(f => f.FeedbackId);

                entity.Property(f => f.Rating)
                      .IsRequired();

                entity.Property(f => f.Comments)
                      .HasMaxLength(1000);

                entity.Property(f => f.CreatedAt)
                      .HasDefaultValueSql("GETUTCDATE()");

                entity.HasOne(f => f.User)
                      .WithMany(u => u.Feedbacks)
                      .HasForeignKey(f => f.UserId)
                      .OnDelete(DeleteBehavior.Cascade);
            });
        }
    }
}
