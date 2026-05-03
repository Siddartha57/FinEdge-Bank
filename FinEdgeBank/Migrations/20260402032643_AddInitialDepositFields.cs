using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FinEdgeBank.Migrations
{
    /// <inheritdoc />
    public partial class AddInitialDepositFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "FundingAccountId",
                table: "Accounts",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "InitialDeposit",
                table: "Accounts",
                type: "decimal(18,2)",
                precision: 18,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.CreateIndex(
                name: "IX_Accounts_FundingAccountId",
                table: "Accounts",
                column: "FundingAccountId");

            migrationBuilder.AddForeignKey(
                name: "FK_Accounts_Accounts_FundingAccountId",
                table: "Accounts",
                column: "FundingAccountId",
                principalTable: "Accounts",
                principalColumn: "AccountId",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Accounts_Accounts_FundingAccountId",
                table: "Accounts");

            migrationBuilder.DropIndex(
                name: "IX_Accounts_FundingAccountId",
                table: "Accounts");

            migrationBuilder.DropColumn(
                name: "FundingAccountId",
                table: "Accounts");

            migrationBuilder.DropColumn(
                name: "InitialDeposit",
                table: "Accounts");
        }
    }
}
