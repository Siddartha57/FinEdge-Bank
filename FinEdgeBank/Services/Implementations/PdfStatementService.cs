using FinEdgeBank.DTOs.Reports;
using FinEdgeBank.Services.Interfaces;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace FinEdgeBank.Services.Implementations
{
    public class PdfStatementService : IPdfStatementService
    {
        public PdfStatementService()
        {
            QuestPDF.Settings.License = LicenseType.Community;
        }

        public byte[] GenerateStatementPdf(AccountStatementDto statementData)
        {
            var document = Document.Create(container =>
            {
                container.Page(page =>
                {
                    page.Size(PageSizes.A4);
                    page.Margin(2, Unit.Centimetre);
                    page.PageColor(Colors.White);
                    page.DefaultTextStyle(x => x.FontSize(10).FontFamily(Fonts.Arial));

                    page.Header().Element(x => ComposeHeader(x, statementData));
                    page.Content().Element(x => ComposeContent(x, statementData));
                    page.Footer().Element(ComposeFooter);
                });
            });

            return document.GeneratePdf();
        }

        private void ComposeHeader(IContainer container, AccountStatementDto data)
        {
            container.Row(row =>
            {
                row.RelativeItem().Column(column =>
                {
                    column.Item().Text("FinEdge Bank").FontSize(24).SemiBold().FontColor(Colors.Blue.Darken2);
                    column.Item().Text(data.BranchName ?? "Head Office").FontSize(14).FontColor(Colors.Grey.Darken2);
                    column.Item().Text(data.BranchAddress ?? "Corporate Address").FontColor(Colors.Grey.Medium);
                    if (!string.IsNullOrEmpty(data.IFSCCode))
                    {
                        column.Item().Text($"IFSC Code: {data.IFSCCode}").FontColor(Colors.Grey.Medium);
                    }
                });

                row.ConstantItem(150).Column(column =>
                {
                    column.Item().AlignRight().Text("ACCOUNT STATEMENT").FontSize(16).SemiBold();
                    column.Item().AlignRight().Text($"Date: {data.GeneratedAt:dd-MMM-yyyy}");
                    column.Item().AlignRight().Text($"Period: {data.StatementPeriod}");
                });
            });
        }

        private void ComposeContent(IContainer container, AccountStatementDto data)
        {
            container.PaddingVertical(1, Unit.Centimetre).Column(column =>
            {
                column.Spacing(20);

                column.Item().Row(row =>
                {
                    row.RelativeItem().Column(c =>
                    {
                        c.Item().Text("Account Holder Details:").SemiBold().FontSize(12);
                        c.Item().Text(data.CustomerName).SemiBold();
                        c.Item().Text(data.CustomerAddress);
                        c.Item().Text(data.CustomerEmail);
                    });

                    row.RelativeItem().AlignRight().Column(c =>
                    {
                        c.Item().Text("Account Details:").SemiBold().FontSize(12);
                        c.Item().Text($"Account Number: {data.AccountNumber}").SemiBold();
                        c.Item().Text($"Account Type: {data.AccountType}");
                        c.Item().Text($"Current Balance: {data.CurrentBalance:C}").SemiBold().FontColor(Colors.Green.Darken2);
                    });
                });

                column.Item().Element(c => ComposeTable(c, data));
            });
        }

        private void ComposeTable(IContainer container, AccountStatementDto data)
        {
            container.Table(table =>
            {
                table.ColumnsDefinition(columns =>
                {
                    columns.ConstantColumn(80);
                    columns.RelativeColumn();
                    columns.ConstantColumn(80);
                    columns.ConstantColumn(80);
                    columns.ConstantColumn(80);
                });

                table.Header(header =>
                {
                    header.Cell().Element(CellStyle).Text("Date").SemiBold();
                    header.Cell().Element(CellStyle).Text("Transaction Details").SemiBold();
                    header.Cell().Element(CellStyle).AlignRight().Text("Withdrawals").SemiBold();
                    header.Cell().Element(CellStyle).AlignRight().Text("Deposits").SemiBold();
                    header.Cell().Element(CellStyle).AlignRight().Text("Balance").SemiBold();

                    static IContainer CellStyle(IContainer container)
                    {
                        return container.DefaultTextStyle(x => x.SemiBold()).PaddingVertical(5).BorderBottom(1).BorderColor(Colors.Black);
                    }
                });

                foreach (var txn in data.Transactions.Items)
                {
                    table.Cell().Element(CellStyle).Text(txn.TransactionDate.ToString("dd-MMM-yyyy"));
                    table.Cell().Element(CellStyle).Text($"{txn.TransactionType} - {txn.Remarks}");

                    if (txn.IsCredit)
                    {
                        table.Cell().Element(CellStyle).AlignRight().Text("");
                        table.Cell().Element(CellStyle).AlignRight().Text(txn.Amount.ToString("N2")).FontColor(Colors.Green.Darken2);
                    }
                    else
                    {
                        table.Cell().Element(CellStyle).AlignRight().Text(txn.Amount.ToString("N2")).FontColor(Colors.Red.Darken2);
                        table.Cell().Element(CellStyle).AlignRight().Text("");
                    }

                    string balanceText = txn.BalanceAfterTransaction == 0 ? "-" : txn.BalanceAfterTransaction.ToString("N2");
                    table.Cell().Element(CellStyle).AlignRight().Text(balanceText);
                    
                    static IContainer CellStyle(IContainer container)
                    {
                        return container.BorderBottom(1).BorderColor(Colors.Grey.Lighten2).PaddingVertical(5);
                    }
                }
            });
        }

        private void ComposeFooter(IContainer container)
        {
            container.AlignCenter().Text(x =>
            {
                x.Span("Page ");
                x.CurrentPageNumber();
                x.Span(" of ");
                x.TotalPages();
            });
        }

        public byte[] GenerateFinancialPerformanceReportPdf(FinancialPerformanceReportDto reportData)
        {
            var document = Document.Create(container =>
            {
                container.Page(page =>
                {
                    page.Size(PageSizes.A4);
                    page.Margin(2, Unit.Centimetre);
                    page.PageColor(Colors.White);
                    page.DefaultTextStyle(x => x.FontSize(10).FontFamily(Fonts.Arial));

                    page.Header().Element(x => ComposePerformanceHeader(x, reportData));
                    page.Content().Element(x => ComposePerformanceContent(x, reportData));
                    page.Footer().Element(ComposeFooter);
                });
            });

            return document.GeneratePdf();
        }

        private void ComposePerformanceHeader(IContainer container, FinancialPerformanceReportDto data)
        {
            container.Row(row =>
            {
                row.RelativeItem().Column(column =>
                {
                    column.Item().Text("FinEdge Bank").FontSize(24).SemiBold().FontColor(Colors.Blue.Darken2);
                    column.Item().Text("Corporate Dashboard").FontSize(14).FontColor(Colors.Grey.Darken2);
                    column.Item().Text("Internal Financial Overview").FontColor(Colors.Grey.Medium);
                });

                row.ConstantItem(200).Column(column =>
                {
                    column.Item().AlignRight().Text("PERFORMANCE REPORT").FontSize(16).SemiBold();
                    column.Item().AlignRight().Text($"Generated: {data.GeneratedAt:dd-MMM-yyyy HH:mm}");
                    column.Item().AlignRight().Text($"Requested By: {data.RequestedBy}");
                });
            });
        }

        private void ComposePerformanceContent(IContainer container, FinancialPerformanceReportDto data)
        {
            container.PaddingVertical(1, Unit.Centimetre).Column(column =>
            {
                column.Spacing(20);

                column.Item().Text("System Overview Configuration").FontSize(14).SemiBold().FontColor(Colors.Blue.Darken2);

                // Accounts Summary
                column.Item().Section("Accounts").Column(c =>
                {
                    c.Item().Text("Deposit Accounts Summary").FontSize(12).SemiBold().Underline();
                    c.Item().PaddingTop(5).Table(table =>
                    {
                        table.ColumnsDefinition(col =>
                        {
                            col.RelativeColumn();
                            col.RelativeColumn();
                            col.RelativeColumn();
                            col.RelativeColumn();
                        });

                        table.Header(header =>
                        {
                            header.Cell().Element(BlockStyle).Text("Total Accounts").SemiBold();
                            header.Cell().Element(BlockStyle).Text("Active Accounts").SemiBold();
                            header.Cell().Element(BlockStyle).Text("Inactive Accounts").SemiBold();
                            header.Cell().Element(BlockStyle).AlignRight().Text("Total Balances").SemiBold();
                        });

                        table.Cell().Element(ValueStyle).Text(data.TotalAccounts.ToString());
                        table.Cell().Element(ValueStyle).Text(data.ActiveAccounts.ToString());
                        table.Cell().Element(ValueStyle).Text(data.InactiveAccounts.ToString());
                        table.Cell().Element(ValueStyle).AlignRight().Text(data.TotalDepositBalance.ToString("C")).FontColor(Colors.Green.Darken2).SemiBold();
                    });
                });

                // Transactions Summary
                column.Item().Section("Transactions").Column(c =>
                {
                    c.Item().Text("Transactions Summary (Completed)").FontSize(12).SemiBold().Underline();
                    c.Item().PaddingTop(5).Table(table =>
                    {
                        table.ColumnsDefinition(col =>
                        {
                            col.RelativeColumn();
                            col.RelativeColumn();
                            col.RelativeColumn();
                            col.RelativeColumn();
                        });

                        table.Header(header =>
                        {
                            header.Cell().Element(BlockStyle).Text("Total Volume").SemiBold();
                            header.Cell().Element(BlockStyle).Text("Deposits Vol").SemiBold();
                            header.Cell().Element(BlockStyle).Text("Withdrawals Vol").SemiBold();
                            header.Cell().Element(BlockStyle).AlignRight().Text("Transfers Vol").SemiBold();
                        });

                        table.Cell().Element(ValueStyle).Text(data.TotalTransactionVolume.ToString("C"));
                        table.Cell().Element(ValueStyle).Text(data.TotalDepositsVolume.ToString("C")).FontColor(Colors.Green.Darken2);
                        table.Cell().Element(ValueStyle).Text(data.TotalWithdrawalsVolume.ToString("C")).FontColor(Colors.Red.Darken2);
                        table.Cell().Element(ValueStyle).AlignRight().Text(data.TotalTransfersVolume.ToString("C")).FontColor(Colors.Orange.Darken2);
                    });
                    c.Item().PaddingTop(5).AlignRight().Text($"Total Processed Transactions: {data.TotalTransactionCount}").Italic().FontSize(9);
                });

                // Loans Summary
                column.Item().Section("Loans").Column(c =>
                {
                    c.Item().Text("Loans & Asset Book").FontSize(12).SemiBold().Underline();
                    c.Item().PaddingTop(5).Table(table =>
                    {
                        table.ColumnsDefinition(col =>
                        {
                            col.RelativeColumn();
                            col.RelativeColumn();
                            col.RelativeColumn();
                            col.RelativeColumn();
                        });

                        table.Header(header =>
                        {
                            header.Cell().Element(BlockStyle).Text("Total Applied").SemiBold();
                            header.Cell().Element(BlockStyle).Text("Approved").SemiBold();
                            header.Cell().Element(BlockStyle).Text("Disbursed").SemiBold();
                            header.Cell().Element(BlockStyle).AlignRight().Text("Amount Disbursed").SemiBold();
                        });

                        table.Cell().Element(ValueStyle).Text(data.TotalLoansApplied.ToString());
                        table.Cell().Element(ValueStyle).Text(data.TotalLoansApproved.ToString());
                        table.Cell().Element(ValueStyle).Text(data.TotalLoansDisbursed.ToString());
                        table.Cell().Element(ValueStyle).AlignRight().Text(data.TotalAmountDisbursed.ToString("C")).FontColor(Colors.Blue.Darken2).SemiBold();
                    });
                    c.Item().PaddingTop(5).AlignRight().Text($"Total Value of Pending Loans: {data.TotalAmountPending:C}").Italic().FontSize(9);
                });

                IContainer BlockStyle(IContainer c) => c.DefaultTextStyle(x => x.SemiBold()).PaddingVertical(5).BorderBottom(1).BorderColor(Colors.Black);
                IContainer ValueStyle(IContainer c) => c.BorderBottom(1).BorderColor(Colors.Grey.Lighten2).PaddingVertical(5);
            });
        }
    }
}
