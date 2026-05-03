namespace FinEdgeBank.Helpers
{
    public static class ReferenceIdGenerator
    {
        /// <summary>
        /// Generates a realistic banking-style reference ID.
        /// For date-based IDs: PREFIX + yyyyMMdd + 6-digit zero-padded sequence (e.g., TXN20260403000001)
        /// For static IDs: PREFIX + 4-digit zero-padded sequence (e.g., BNK0001)
        /// </summary>
        public static string Generate(string prefix, int id, bool includeDate = true)
        {
            if (includeDate)
                return $"{prefix}{DateTimeHelper.Now:yyyyMMdd}{id:D6}";
            return $"{prefix}{id:D4}";
        }
    }
}
