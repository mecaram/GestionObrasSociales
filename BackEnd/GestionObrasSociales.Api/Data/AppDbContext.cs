using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }
}
