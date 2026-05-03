using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FinEdgeBank.Migrations
{
    /// <inheritdoc />
    public partial class AddRealisticRefIds : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CustomerRefId",
                table: "Users",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TransactionRefId",
                table: "Transactions",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LoanTypeCode",
                table: "LoanTypes",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LoanRefId",
                table: "Loans",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RepaymentRefId",
                table: "LoanRepayments",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BranchRefId",
                table: "Branches",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BeneficiaryRefId",
                table: "Beneficiaries",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BankRefId",
                table: "Banks",
                type: "nvarchar(10)",
                maxLength: 10,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "AuditRefId",
                table: "AuditLogs",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Users_CustomerRefId",
                table: "Users",
                column: "CustomerRefId",
                unique: true,
                filter: "[CustomerRefId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Transactions_TransactionRefId",
                table: "Transactions",
                column: "TransactionRefId",
                unique: true,
                filter: "[TransactionRefId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_LoanTypes_LoanTypeCode",
                table: "LoanTypes",
                column: "LoanTypeCode",
                unique: true,
                filter: "[LoanTypeCode] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Loans_LoanRefId",
                table: "Loans",
                column: "LoanRefId",
                unique: true,
                filter: "[LoanRefId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_LoanRepayments_RepaymentRefId",
                table: "LoanRepayments",
                column: "RepaymentRefId",
                unique: true,
                filter: "[RepaymentRefId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Branches_BranchRefId",
                table: "Branches",
                column: "BranchRefId",
                unique: true,
                filter: "[BranchRefId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Beneficiaries_BeneficiaryRefId",
                table: "Beneficiaries",
                column: "BeneficiaryRefId",
                unique: true,
                filter: "[BeneficiaryRefId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_Banks_BankRefId",
                table: "Banks",
                column: "BankRefId",
                unique: true,
                filter: "[BankRefId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_AuditLogs_AuditRefId",
                table: "AuditLogs",
                column: "AuditRefId",
                unique: true,
                filter: "[AuditRefId] IS NOT NULL");

            // ══════════════════ BACKFILL EXISTING DATA ══════════════════

            migrationBuilder.Sql(
                "UPDATE Users SET CustomerRefId = 'CUS' + FORMAT(GETUTCDATE(), 'yyyyMMdd') + RIGHT('000000' + CAST(UserId AS VARCHAR), 6) WHERE CustomerRefId IS NULL");

            migrationBuilder.Sql(
                "UPDATE Transactions SET TransactionRefId = 'TXN' + FORMAT(GETUTCDATE(), 'yyyyMMdd') + RIGHT('000000' + CAST(TransactionId AS VARCHAR), 6) WHERE TransactionRefId IS NULL");

            migrationBuilder.Sql(
                "UPDATE Loans SET LoanRefId = 'LN' + FORMAT(GETUTCDATE(), 'yyyyMMdd') + RIGHT('000000' + CAST(LoanId AS VARCHAR), 6) WHERE LoanRefId IS NULL");

            migrationBuilder.Sql(
                "UPDATE LoanRepayments SET RepaymentRefId = 'RPY' + FORMAT(GETUTCDATE(), 'yyyyMMdd') + RIGHT('000000' + CAST(LoanRepaymentId AS VARCHAR), 6) WHERE RepaymentRefId IS NULL");

            migrationBuilder.Sql(
                "UPDATE Beneficiaries SET BeneficiaryRefId = 'BEN' + FORMAT(GETUTCDATE(), 'yyyyMMdd') + RIGHT('000000' + CAST(BeneficiaryId AS VARCHAR), 6) WHERE BeneficiaryRefId IS NULL");

            migrationBuilder.Sql(
                "UPDATE AuditLogs SET AuditRefId = 'AUD' + FORMAT(GETUTCDATE(), 'yyyyMMdd') + RIGHT('000000' + CAST(AuditLogId AS VARCHAR), 6) WHERE AuditRefId IS NULL");

            migrationBuilder.Sql(
                "UPDATE Banks SET BankRefId = 'BNK' + RIGHT('0000' + CAST(BankId AS VARCHAR), 4) WHERE BankRefId IS NULL");

            migrationBuilder.Sql(
                "UPDATE Branches SET BranchRefId = 'BR' + RIGHT('0000' + CAST(BranchId AS VARCHAR), 4) WHERE BranchRefId IS NULL");

            migrationBuilder.Sql(
                "UPDATE LoanTypes SET LoanTypeCode = 'LT' + RIGHT('0000' + CAST(LoanTypeId AS VARCHAR), 4) WHERE LoanTypeCode IS NULL");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Users_CustomerRefId",
                table: "Users");

            migrationBuilder.DropIndex(
                name: "IX_Transactions_TransactionRefId",
                table: "Transactions");

            migrationBuilder.DropIndex(
                name: "IX_LoanTypes_LoanTypeCode",
                table: "LoanTypes");

            migrationBuilder.DropIndex(
                name: "IX_Loans_LoanRefId",
                table: "Loans");

            migrationBuilder.DropIndex(
                name: "IX_LoanRepayments_RepaymentRefId",
                table: "LoanRepayments");

            migrationBuilder.DropIndex(
                name: "IX_Branches_BranchRefId",
                table: "Branches");

            migrationBuilder.DropIndex(
                name: "IX_Beneficiaries_BeneficiaryRefId",
                table: "Beneficiaries");

            migrationBuilder.DropIndex(
                name: "IX_Banks_BankRefId",
                table: "Banks");

            migrationBuilder.DropIndex(
                name: "IX_AuditLogs_AuditRefId",
                table: "AuditLogs");

            migrationBuilder.DropColumn(
                name: "CustomerRefId",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "TransactionRefId",
                table: "Transactions");

            migrationBuilder.DropColumn(
                name: "LoanTypeCode",
                table: "LoanTypes");

            migrationBuilder.DropColumn(
                name: "LoanRefId",
                table: "Loans");

            migrationBuilder.DropColumn(
                name: "RepaymentRefId",
                table: "LoanRepayments");

            migrationBuilder.DropColumn(
                name: "BranchRefId",
                table: "Branches");

            migrationBuilder.DropColumn(
                name: "BeneficiaryRefId",
                table: "Beneficiaries");

            migrationBuilder.DropColumn(
                name: "BankRefId",
                table: "Banks");

            migrationBuilder.DropColumn(
                name: "AuditRefId",
                table: "AuditLogs");
        }
    }
}
