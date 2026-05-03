using FinEdgeBank.Data;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Middleware
{
    public class JwtBlacklistMiddleware
    {
        private readonly RequestDelegate _next;

        public JwtBlacklistMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context, AppDbContext dbContext)
        {
            // Extract the token from the Authorization header
            var authorizationHeader = context.Request.Headers["Authorization"].FirstOrDefault();
            
            if (!string.IsNullOrEmpty(authorizationHeader) && authorizationHeader.StartsWith("Bearer "))
            {
                var token = authorizationHeader.Substring("Bearer ".Length).Trim();

                // Check if token exists in blacklist
                var isBlacklisted = await dbContext.TokenBlacklists.AnyAsync(t => t.Token == token);

                if (isBlacklisted)
                {
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    context.Response.ContentType = "application/json";
                    await context.Response.WriteAsync("{\"message\": \"Extracted token is blacklisted or invalid.\"}");
                    return;
                }
            }

            await _next(context);
        }
    }
}
