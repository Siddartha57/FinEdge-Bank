using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;
using System.Net;
using FinEdgeBank.DTOs.Common;

namespace FinEdgeBank.Middleware
{
    public class GlobalExceptionHandler : IExceptionHandler
    {
        private readonly ILogger<GlobalExceptionHandler> _logger;

        public GlobalExceptionHandler(ILogger<GlobalExceptionHandler> logger)
        {
            _logger = logger;
        }

        public async ValueTask<bool> TryHandleAsync(
            HttpContext httpContext,
            Exception exception,
            CancellationToken cancellationToken)
        {
            _logger.LogError(exception,
                "An error occurred while processing your request: {Message}", exception.Message);

            var errorResponse = new ErrorResponse
            {
                Message = exception.Message
            };

            switch (exception)
            {
                case BadHttpRequestException:
                    errorResponse.StatusCode = (int)HttpStatusCode.BadRequest;
                    errorResponse.Title = "Bad Request";
                    break;

                case KeyNotFoundException:
                    errorResponse.StatusCode = (int)HttpStatusCode.NotFound;
                    errorResponse.Title = "Resource Not Found";
                    break;

                case UnauthorizedAccessException:
                    errorResponse.StatusCode = (int)HttpStatusCode.Unauthorized;
                    errorResponse.Title = "Unauthorized";
                    break;

                case InvalidOperationException:
                    errorResponse.StatusCode = (int)HttpStatusCode.Conflict;
                    errorResponse.Title = "Invalid Operation";
                    break;

                case ArgumentException:
                    errorResponse.StatusCode = (int)HttpStatusCode.BadRequest;
                    errorResponse.Title = "Invalid Argument";
                    break;

                case DbUpdateException dbEx:
                    errorResponse.StatusCode = (int)HttpStatusCode.Conflict;
                    errorResponse.Title = "Database Conflict";
                    errorResponse.Message = dbEx.InnerException?.Message?.Contains("unique", StringComparison.OrdinalIgnoreCase) == true
                        ? "A record with the same unique value already exists. Please check your input and try again."
                        : dbEx.InnerException?.Message?.Contains("FOREIGN KEY", StringComparison.OrdinalIgnoreCase) == true
                            ? "This operation references a record that does not exist or cannot be deleted because it is in use."
                            : "A database error occurred while saving your changes. Please try again.";
                    break;

                case FormatException:
                    errorResponse.StatusCode = (int)HttpStatusCode.BadRequest;
                    errorResponse.Title = "Invalid Format";
                    errorResponse.Message = "The provided data is in an invalid format. Please check your input.";
                    break;

                case TimeoutException:
                    errorResponse.StatusCode = (int)HttpStatusCode.RequestTimeout;
                    errorResponse.Title = "Request Timeout";
                    errorResponse.Message = "The request took too long to process. Please try again.";
                    break;

                case OperationCanceledException:
                    errorResponse.StatusCode = (int)HttpStatusCode.BadRequest;
                    errorResponse.Title = "Request Cancelled";
                    errorResponse.Message = "The request was cancelled.";
                    break;

                default:
                    errorResponse.StatusCode = (int)HttpStatusCode.InternalServerError;
                    errorResponse.Title = "Internal Server Error";
                    errorResponse.Message = "An unexpected error occurred. Please try again later.";
                    break;
            }

            httpContext.Response.StatusCode = errorResponse.StatusCode;

            await httpContext.Response
                .WriteAsJsonAsync(errorResponse, cancellationToken);

            return true;
        }
    }
}
