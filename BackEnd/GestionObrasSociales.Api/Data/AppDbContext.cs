using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Data;

/// <summary>
/// Contexto sobre la base existente ObrasSociales. Todas las tablas ya existen,
/// por eso se excluyen de las migraciones: EF no las crea ni las modifica.
/// </summary>
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<Beneficiario> Beneficiarios => Set<Beneficiario>();
    public DbSet<Medico> Medicos => Set<Medico>();
    public DbSet<Especialidad> Especialidades => Set<Especialidad>();
    public DbSet<Categoria> Categorias => Set<Categoria>();
    public DbSet<Grupo> Grupos => Set<Grupo>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Beneficiario>(e =>
        {
            e.ToTable("Beneficiarios", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(b => b.NroDoc).HasName("PK_Beneficiarios");

            e.Property(b => b.NroDoc).HasColumnName("NroDoc").HasMaxLength(10).IsUnicode(false).ValueGeneratedNever();
            e.Property(b => b.TipoDoc).HasColumnName("TipoDoc").HasMaxLength(10).IsUnicode(false).HasDefaultValue("DNI");
            e.Property(b => b.Nombre).HasColumnName("Beneficiario").HasMaxLength(80).IsUnicode(false);
            e.Property(b => b.TipoBeneficiario).HasColumnName("TipoBeneficiario");
            e.Property(b => b.FechaNacimiento).HasColumnName("FechaNacimiento");
            e.Property(b => b.TelefonoFijo).HasColumnName("TelefonoFijo").HasMaxLength(80).IsUnicode(false);
            e.Property(b => b.TelefonoCelular).HasColumnName("TelefonoCelular").HasMaxLength(80).IsUnicode(false);
            e.Property(b => b.CorreoElectronico).HasColumnName("CorreoElectronico").HasMaxLength(200).IsUnicode(false);
            e.Property(b => b.Modalidad).HasColumnName("ModalidadBeneficiario").HasMaxLength(200).IsUnicode(false);
            e.Property(b => b.Titular).HasColumnName("Titular");
        });

        modelBuilder.Entity<Medico>(e =>
        {
            e.ToTable("Medicos", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(m => m.Id).HasName("PK_Medicos");

            e.Property(m => m.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(m => m.Nombre).HasColumnName("Medico").HasMaxLength(80).IsUnicode(false);
            e.Property(m => m.IdCategoria).HasColumnName("IdCategoria").HasMaxLength(1).IsFixedLength().IsUnicode(false);
            e.Property(m => m.MatriculaProvincial).HasColumnName("MP");
            e.Property(m => m.MatriculaNacional).HasColumnName("MN");
            e.Property(m => m.IdEspecialidad).HasColumnName("IdEspecialidad");

            // La base no tiene clave foránea; la relación se usa solo para leer el nombre (LEFT JOIN).
            e.HasOne(m => m.Especialidad).WithMany().HasForeignKey(m => m.IdEspecialidad);
        });

        modelBuilder.Entity<Especialidad>(e =>
        {
            e.ToTable("Especialidades", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(x => x.Id).HasName("PK_Especialidades");

            e.Property(x => x.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(x => x.Nombre).HasColumnName("Especialidad").HasMaxLength(80).IsUnicode(false);
        });

        modelBuilder.Entity<Categoria>(e =>
        {
            e.ToTable("Categorias", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(x => x.Id).HasName("PK_Categorias");

            e.Property(x => x.Id).HasColumnName("Id").HasMaxLength(1).IsFixedLength().IsUnicode(false).ValueGeneratedNever();
            e.Property(x => x.Diferenciado).HasColumnName("Diferenciado").HasColumnType("money");
        });

        modelBuilder.Entity<Grupo>(e =>
        {
            e.ToTable("Grupos", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(g => g.Id).HasName("PK_Grupos");

            e.Property(g => g.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(g => g.Nombre).HasColumnName("Grupo").HasMaxLength(80).IsUnicode(false);
            e.Property(g => g.HonorariosDirecto).HasColumnName("HonorariosD").HasColumnType("money");
            e.Property(g => g.GastosDirecto).HasColumnName("GastosD").HasColumnType("money");
            e.Property(g => g.HonorariosNoDirecto).HasColumnName("HonorariosM").HasColumnType("money");
            e.Property(g => g.GastosNoDirecto).HasColumnName("GastosM").HasColumnType("money");
            e.Property(g => g.Tipo).HasColumnName("Tipo").HasMaxLength(50).IsUnicode(false);
        });
    }
}
