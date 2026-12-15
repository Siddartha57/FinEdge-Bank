namespace FinEdgeBank.Helpers
{
    public static class DateTimeHelper
    {
        private static readonly TimeZoneInfo IstZone = TimeZoneInfo.FindSystemTimeZoneById(
            OperatingSystem.IsWindows() ? "India Standard Time" : "Asia/Kolkata");
        public static DateTime Now => TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, IstZone);
    }
}
