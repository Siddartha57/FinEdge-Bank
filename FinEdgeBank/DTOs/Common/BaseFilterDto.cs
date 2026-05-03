namespace FinEdgeBank.DTOs.Common
{
    public class BaseFilterDto
    {
        // Search
        public string? SearchTerm { get; set; }

        // Sorting
        public string? SortBy { get; set; }
        public bool SortDescending { get; set; } = true; // Default to descending

        // Pagination
        public int Page { get; set; } = 1;

        private int _pageSize = 10;
        public int PageSize
        {
            get => _pageSize;
            set => _pageSize = (value > 50) ? 50 : value; // Max page size 50
        }
    }
}
