using FinEdgeBank.DTOs.Reports;

namespace FinEdgeBank.Services.Interfaces
{
    public interface IPdfStatementService
    {
        byte[] GenerateStatementPdf(AccountStatementDto statementData);
        byte[] GenerateFinancialPerformanceReportPdf(FinancialPerformanceReportDto reportData);
    }
}
