using FinEdgeBank.Data;
using FinEdgeBank.Models;
using Microsoft.EntityFrameworkCore;

namespace FinEdgeBank.Helpers
{
    public static class DbSeeder
    {
        public static async Task SeedAdminAsync(IServiceProvider serviceProvider)
        {
            using var scope = serviceProvider.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();

            // Ensure roles exist
            if (!await context.Roles.AnyAsync())
            {
                context.Roles.AddRange(
                    new Role { RoleName = "Admin" },
                    new Role { RoleName = "Employee" },
                    new Role { RoleName = "Customer" }
                );
                await context.SaveChangesAsync();
            }

            // Get Admin role
            var adminRole = await context.Roles.FirstOrDefaultAsync(r => r.RoleName == "Admin");
            if (adminRole == null) return;

            // Check if admin user exists
            var adminExists = await context.Users.AnyAsync(u => u.RoleId == adminRole.RoleId);
            if (adminExists) return;

            // Create admin user with BCrypt hashed password
            var admin = new User
            {
                FirstName = "Siddartha",
                LastName = "Reddy",
                Email = "siddarthareddy67@gmail.com",
                PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123"),
                PhoneNumber = "9133333337",
                Gender = "Male",
                DateOfBirth = new DateTime(2004, 11, 05),
                RoleId = adminRole.RoleId,
                IsActive = true,
                CreatedAt = DateTimeHelper.Now
            };

            context.Users.Add(admin);
            await context.SaveChangesAsync();

            // Generate realistic customer reference ID for admin
            admin.CustomerRefId = ReferenceIdGenerator.Generate("CUS", admin.UserId);
            await context.SaveChangesAsync();
        }
    }
}
