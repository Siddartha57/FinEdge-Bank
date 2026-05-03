using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FinEdgeBank.Migrations
{
    /// <inheritdoc />
    public partial class EnhanceSchemaDetails : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "LastLoginAt",
                table: "Users",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "ProfileImageUrl",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Description",
                table: "LoanTypes",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "MaxLoanAmount",
                table: "LoanTypes",
                type: "decimal(18,2)",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "MinLoanAmount",
                table: "LoanTypes",
                type: "decimal(18,2)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RejectionReason",
                table: "Loans",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Address",
                table: "CustomerDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "City",
                table: "CustomerDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Nationality",
                table: "CustomerDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Pincode",
                table: "CustomerDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "State",
                table: "CustomerDetails",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BankCode",
                table: "Banks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeadquartersCity",
                table: "Banks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "LogoUrl",
                table: "Banks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Website",
                table: "Banks",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "NomineeDetails",
                table: "Accounts",
                type: "nvarchar(max)",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "LastLoginAt",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ProfileImageUrl",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "Description",
                table: "LoanTypes");

            migrationBuilder.DropColumn(
                name: "MaxLoanAmount",
                table: "LoanTypes");

            migrationBuilder.DropColumn(
                name: "MinLoanAmount",
                table: "LoanTypes");

            migrationBuilder.DropColumn(
                name: "RejectionReason",
                table: "Loans");

            migrationBuilder.DropColumn(
                name: "Address",
                table: "CustomerDetails");

            migrationBuilder.DropColumn(
                name: "City",
                table: "CustomerDetails");

            migrationBuilder.DropColumn(
                name: "Nationality",
                table: "CustomerDetails");

            migrationBuilder.DropColumn(
                name: "Pincode",
                table: "CustomerDetails");

            migrationBuilder.DropColumn(
                name: "State",
                table: "CustomerDetails");

            migrationBuilder.DropColumn(
                name: "BankCode",
                table: "Banks");

            migrationBuilder.DropColumn(
                name: "HeadquartersCity",
                table: "Banks");

            migrationBuilder.DropColumn(
                name: "LogoUrl",
                table: "Banks");

            migrationBuilder.DropColumn(
                name: "Website",
                table: "Banks");

            migrationBuilder.DropColumn(
                name: "NomineeDetails",
                table: "Accounts");
        }
    }
}
