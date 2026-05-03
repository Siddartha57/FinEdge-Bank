using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FinEdgeBank.Migrations
{
    /// <inheritdoc />
    public partial class AddPasswordResetOTPFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "ResetPasswordOTP",
                table: "Users",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "ResetPasswordOTPExpiry",
                table: "Users",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "ResetPasswordOTP",
                table: "Users");

            migrationBuilder.DropColumn(
                name: "ResetPasswordOTPExpiry",
                table: "Users");
        }
    }
}
