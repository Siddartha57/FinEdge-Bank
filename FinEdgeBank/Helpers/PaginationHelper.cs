using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.Helpers
{
    public static class PaginationHelper
    {
        public static PaginatedResponseDto<T> Paginate<T>(List<T> items, int page, int pageSize)
        {
            if (page < 1) page = 1;
            if (pageSize < 1) pageSize = 10;
            if (pageSize > 100) pageSize = 100;

            var totalCount = items.Count;
            var pagedItems = items
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToList();

            return new PaginatedResponseDto<T>
            {
                Items = pagedItems,
                Page = page,
                PageSize = pageSize,
                TotalCount = totalCount
            };
        }
    }
}
