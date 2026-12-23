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
    public DbSet<Grupo> Grupos => Set<Grupo>();
    public DbSet<PracticaNomenclador> Nomenclador => Set<PracticaNomenclador>();
    public DbSet<Prestador> Prestadores => Set<Prestador>();
    public DbSet<Liquidacion> Liquidaciones => Set<Liquidacion>();
    public DbSet<LiquidacionDetalle> LiquidacionesDetalle => Set<LiquidacionDetalle>();
    public DbSet<MetodoPago> MetodosPago => Set<MetodoPago>();
    public DbSet<Consultorio> Consultorios => Set<Consultorio>();
    public DbSet<Servicio> Servicios => Set<Servicio>();
    public DbSet<Localidad> Localidades => Set<Localidad>();
    public DbSet<Cuenta> Cuentas => Set<Cuenta>();
    public DbSet<Banco> Bancos => Set<Banco>();
    public DbSet<Empresa> Empresas => Set<Empresa>();
    public DbSet<Proveedor> Proveedores => Set<Proveedor>();
    public DbSet<ImporteSuscripcion> ImportesSuscripciones => Set<ImporteSuscripcion>();
    public DbSet<Familiar> Familiares => Set<Familiar>();
    public DbSet<GastoCompartido> GastosCompartidos => Set<GastoCompartido>();
    public DbSet<Cierre> Cierres => Set<Cierre>();
    public DbSet<CobranzaSuscripcion> CobranzasSuscripciones => Set<CobranzaSuscripcion>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Beneficiario>(e =>
        {
            e.ToTable("Beneficiarios", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(b => b.Id).HasName("PK_Beneficiarios");

            e.Property(b => b.Id).HasColumnName("Id").UseIdentityColumn();

            e.Property(b => b.NroDoc).HasColumnName("NroDoc").HasMaxLength(10).IsUnicode(false);
            e.Property(b => b.TipoDoc).HasColumnName("TipoDoc").HasMaxLength(10).IsUnicode(false).HasDefaultValue("DNI");
            e.Property(b => b.Nombre).HasColumnName("Beneficiario").HasMaxLength(80).IsUnicode(false);
            e.Property(b => b.TipoBeneficiario).HasColumnName("TipoBeneficiario");
            e.Property(b => b.FechaNacimiento).HasColumnName("FechaNacimiento");
            e.Property(b => b.TelefonoFijo).HasColumnName("TelefonoFijo").HasMaxLength(80).IsUnicode(false);
            e.Property(b => b.TelefonoCelular).HasColumnName("TelefonoCelular").HasMaxLength(80).IsUnicode(false);
            e.Property(b => b.CorreoElectronico).HasColumnName("CorreoElectronico").HasMaxLength(200).IsUnicode(false);
            e.Property(b => b.Modalidad).HasColumnName("ModalidadBeneficiario").HasMaxLength(200).IsUnicode(false);
            e.Property(b => b.Titular).HasColumnName("Titular");
            e.Property(b => b.ObraSocial).HasColumnName("ObraSocial");
            e.Property(b => b.Sindicato).HasColumnName("Sindicato");
            e.Property(b => b.Panteon).HasColumnName("Panteon");
        });

        modelBuilder.Entity<Medico>(e =>
        {
            e.ToTable("Medicos", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(m => m.Id).HasName("PK_Medicos");

            e.Property(m => m.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(m => m.Nombre).HasColumnName("Medico").HasMaxLength(80).IsUnicode(false);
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

        modelBuilder.Entity<PracticaNomenclador>(e =>
        {
            e.ToTable("Nomenclador", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(p => p.Id).HasName("PK_Nomenclador");

            e.Property(p => p.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(p => p.Codigo).HasColumnName("Codigo").HasMaxLength(255);
            e.Property(p => p.Nombre).HasColumnName("Nombre").HasMaxLength(255);
            e.Property(p => p.IdGrupo).HasColumnName("IdGrupo");
            e.Property(p => p.Honorarios).HasColumnName("Honorarios");
            e.Property(p => p.Gastos).HasColumnName("Gastos");
            e.Property(p => p.TipoPractica).HasColumnName("TipoPractica").HasMaxLength(50);

            // Sin clave foránea en la base: la relación existe solo en el modelo.
            e.HasOne(p => p.Grupo).WithMany().HasForeignKey(p => p.IdGrupo);
        });

        modelBuilder.Entity<Prestador>(e =>
        {
            e.ToTable("Prestadores", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(p => p.Id).HasName("PK_Prestadores");

            e.Property(p => p.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(p => p.Nombre).HasColumnName("Prestador").HasMaxLength(80).IsUnicode(false);
            e.Property(p => p.Cuit).HasColumnName("CUIT").HasMaxLength(20).IsUnicode(false);
        });

        modelBuilder.Entity<Liquidacion>(e =>
        {
            e.ToTable("Liquidaciones", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(l => l.Id).HasName("PK_Liquidaciones");

            e.Property(l => l.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(l => l.PeriodoMes).HasColumnName("PeriodoMes");
            e.Property(l => l.PeriodoAnio).HasColumnName("PeriodoAnio");
            e.Property(l => l.Titulo).HasColumnName("Titulo").HasMaxLength(50).IsUnicode(false);
            e.Property(l => l.IdPrestador).HasColumnName("IdPrestador");
            e.Property(l => l.FechaLiquidacion).HasColumnName("FechaLiquidacion");

            // Sin claves foráneas en la base: las relaciones existen solo en el modelo.
            e.HasOne(l => l.Prestador).WithMany().HasForeignKey(l => l.IdPrestador);
            e.HasMany(l => l.Detalle).WithOne().HasForeignKey(d => d.IdLiquidacion);
        });

        modelBuilder.Entity<LiquidacionDetalle>(e =>
        {
            e.ToTable("LiquidacionesDetalle", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(d => d.Id).HasName("PK_LiquidacionesDetalle");

            e.Property(d => d.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(d => d.IdLiquidacion).HasColumnName("IdLiquidacion");
            e.Property(d => d.TipoDoc).HasColumnName("TipoDoc").HasMaxLength(80).IsUnicode(false);
            e.Property(d => d.NroDoc).HasColumnName("NroDoc").HasMaxLength(10).IsUnicode(false);
            e.Property(d => d.Beneficiario).HasColumnName("Beneficiario").HasMaxLength(80).IsUnicode(false);
            e.Property(d => d.TipoBeneficiario).HasColumnName("TipoBeneficiario");
            e.Property(d => d.Fecha).HasColumnName("Fecha");
            e.Property(d => d.IdCodigo).HasColumnName("IdCodigo").HasMaxLength(10).IsUnicode(false);
            e.Property(d => d.Nombre).HasColumnName("Nombre").HasMaxLength(80).IsUnicode(false);
            e.Property(d => d.IdGrupo).HasColumnName("IdGrupo");
            e.Property(d => d.TipoPrestacion).HasColumnName("TipoPrestacion").HasMaxLength(80).IsUnicode(false);
            e.Property(d => d.TipoCalculo).HasColumnName("TipoCalculo");
            e.Property(d => d.Gastos).HasColumnName("Gastos").HasColumnType("money");
            e.Property(d => d.CantGastos).HasColumnName("CantGastos");
            e.Property(d => d.SubTotalPrecioGastos).HasColumnName("SubTotalPrecioGastos").HasColumnType("money");
            e.Property(d => d.Honorarios).HasColumnName("Honorarios").HasColumnType("money");
            e.Property(d => d.CantHonorarios).HasColumnName("CantHonorarios");
            e.Property(d => d.SubTotalPrecioHonorarios).HasColumnName("SubTotalPrecioHonorarios").HasColumnType("money");
            e.Property(d => d.Cantidad).HasColumnName("Cantidad");
            e.Property(d => d.ValorUnitario).HasColumnName("ValorUnitario").HasColumnType("money");
            e.Property(d => d.IdMedico).HasColumnName("IdMedico");
            e.Property(d => d.NroComprobante).HasColumnName("NroComprobante");
            e.Property(d => d.ComprobanteParcial).HasColumnName("ComprobanteParcial");
            e.Property(d => d.Reintegrado).HasColumnName("Reintegrado").HasColumnType("money");
            e.Property(d => d.IdMetodoPago).HasColumnName("IdMetodoDePago");
            e.Property(d => d.IdCierre).HasColumnName("IdCierre");

            e.HasOne(d => d.Medico).WithMany().HasForeignKey(d => d.IdMedico);
            e.HasOne(d => d.MetodoPago).WithMany().HasForeignKey(d => d.IdMetodoPago);
        });

        modelBuilder.Entity<MetodoPago>(e =>
        {
            e.ToTable("MetodosDePago", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(m => m.Id).HasName("PK_MetodosDePago");

            e.Property(m => m.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(m => m.Nombre).HasColumnName("Metodo").HasMaxLength(50);
        });

        modelBuilder.Entity<Consultorio>(e =>
        {
            e.ToTable("Consultorios", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(c => c.Id).HasName("PK_Consultorios");

            e.Property(c => c.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(c => c.Nombre).HasColumnName("Consultorio").HasMaxLength(50);
            e.Property(c => c.Profesional).HasColumnName("Profesional").HasMaxLength(50);
            e.Property(c => c.Importe).HasColumnName("Importe").HasColumnType("money");
        });

        modelBuilder.Entity<Servicio>(e =>
        {
            e.ToTable("Servicios", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(s => s.Id).HasName("PK_Servicios");

            e.Property(s => s.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(s => s.Nombre).HasColumnName("Servicio").HasMaxLength(50);
            e.Property(s => s.IdConsultorio).HasColumnName("IdConsultorio");
            e.Property(s => s.Importe).HasColumnName("Importe").HasColumnType("money");
            e.Property(s => s.Cantidad).HasColumnName("Cantidad");
            e.Property(s => s.Total).HasColumnName("Total").HasColumnType("money");
            e.Property(s => s.Actualizacion).HasColumnName("Actualizacion");

            e.HasOne(s => s.Consultorio).WithMany().HasForeignKey(s => s.IdConsultorio);
        });

        modelBuilder.Entity<Localidad>(e =>
        {
            e.ToTable("Localidades", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(l => l.Id).HasName("PK_Localidades");

            e.Property(l => l.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(l => l.Nombre).HasColumnName("Localidad").HasMaxLength(50).IsUnicode(false);
        });

        modelBuilder.Entity<Cuenta>(e =>
        {
            e.ToTable("Cuentas", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(c => c.Id).HasName("PK_Cuentas");

            e.Property(c => c.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(c => c.Nombre).HasColumnName("Cuenta").HasMaxLength(50).IsUnicode(false);
            e.Property(c => c.Grupo).HasColumnName("Grupo").HasMaxLength(50).IsUnicode(false);
        });

        modelBuilder.Entity<Banco>(e =>
        {
            e.ToTable("Bancos", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(b => b.Id).HasName("PK_Bancos");

            e.Property(b => b.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(b => b.Nombre).HasColumnName("Banco").HasMaxLength(50).IsUnicode(false);
            e.Property(b => b.Sucursal).HasColumnName("Sucursal").HasMaxLength(50).IsUnicode(false);
            e.Property(b => b.NroCuenta).HasColumnName("NroCuenta").HasMaxLength(50).IsUnicode(false);
            e.Property(b => b.IdCuenta).HasColumnName("IdCuenta");

            e.HasOne(b => b.Cuenta).WithMany().HasForeignKey(b => b.IdCuenta);
        });

        modelBuilder.Entity<Empresa>(e =>
        {
            e.ToTable("Empresas", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(x => x.Id).HasName("PK_Empresas");

            e.Property(x => x.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(x => x.Nombre).HasColumnName("Empresa").HasMaxLength(50).IsUnicode(false);
            e.Property(x => x.Cuit).HasColumnName("CUIT").HasMaxLength(50).IsUnicode(false);
            e.Property(x => x.Domicilio).HasColumnName("Domicilio").HasMaxLength(50).IsUnicode(false);
            e.Property(x => x.Telefono).HasColumnName("Telefono").HasMaxLength(50).IsUnicode(false);
            e.Property(x => x.IdLocalidad).HasColumnName("IdLocalidad");

            e.HasOne(x => x.Localidad).WithMany().HasForeignKey(x => x.IdLocalidad);
        });

        modelBuilder.Entity<Proveedor>(e =>
        {
            e.ToTable("Proveedores", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(p => p.Id).HasName("PK_Proveedores");

            e.Property(p => p.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(p => p.Nombre).HasColumnName("Proveedor").HasMaxLength(50);
        });

        modelBuilder.Entity<ImporteSuscripcion>(e =>
        {
            e.ToTable("ImportesSuscripciones", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(i => i.Id).HasName("PK_ImportesCuota");

            e.Property(i => i.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(i => i.Suscripcion).HasColumnName("Suscripcion").HasMaxLength(50).IsUnicode(false);
            e.Property(i => i.PeriodoAnio).HasColumnName("PeriodoAnio");
            e.Property(i => i.PeriodoMes).HasColumnName("PeriodoMes");
            e.Property(i => i.Importe).HasColumnName("Importe").HasColumnType("money");
        });

        modelBuilder.Entity<Familiar>(e =>
        {
            e.ToTable("Familiares", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(f => f.Id).HasName("PK_Familiares");

            e.Property(f => f.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(f => f.IdBeneficiario).HasColumnName("IdBeneficiario");
            e.Property(f => f.IdFamiliar).HasColumnName("IdFamiliar");
            e.Property(f => f.Parentesco).HasColumnName("Parentesco").HasMaxLength(200).IsUnicode(false);
        });

        modelBuilder.Entity<GastoCompartido>(e =>
        {
            e.ToTable("GastosCompartidos", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(g => g.Id).HasName("PK_GastosCompartidos");

            e.Property(g => g.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(g => g.FechaCobranza).HasColumnName("FechaCobranza");
            e.Property(g => g.PeriodoMes).HasColumnName("PeriodoMes");
            e.Property(g => g.PeriodoAnio).HasColumnName("PeriodoAnio");
            e.Property(g => g.IdConsultorio).HasColumnName("IdConsultorio");
            e.Property(g => g.Importe).HasColumnName("Importe").HasColumnType("money");
            e.Property(g => g.IdCierre).HasColumnName("IdCierre");
            e.Property(g => g.IdMetodoPago).HasColumnName("IdMetodoDePago");

            e.HasOne(g => g.Consultorio).WithMany().HasForeignKey(g => g.IdConsultorio);
            e.HasOne(g => g.Cierre).WithMany().HasForeignKey(g => g.IdCierre);
            e.HasOne(g => g.MetodoPago).WithMany().HasForeignKey(g => g.IdMetodoPago);
        });

        modelBuilder.Entity<CobranzaSuscripcion>(e =>
        {
            e.ToTable("CobranzasSuscripciones", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(c => c.Id).HasName("PK_CobranzasSuscripciones");

            e.Property(c => c.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(c => c.FechaCobranza).HasColumnName("FechaCobranza").HasColumnType("datetime");
            e.Property(c => c.IdBeneficiario).HasColumnName("IdBeneficiario");
            e.Property(c => c.IdImporteSuscripcion).HasColumnName("IdImporteSuscripcion");
            e.Property(c => c.Importe).HasColumnName("Importe").HasColumnType("money");
            e.Property(c => c.IdCierre).HasColumnName("IdCierre");
            e.Property(c => c.IdRecibo).HasColumnName("IdRecibo");

            e.HasOne(c => c.Beneficiario).WithMany().HasForeignKey(c => c.IdBeneficiario);
            e.HasOne(c => c.ImporteSuscripcion).WithMany().HasForeignKey(c => c.IdImporteSuscripcion);
            e.HasOne(c => c.Cierre).WithMany().HasForeignKey(c => c.IdCierre);
        });

        modelBuilder.Entity<Cierre>(e =>
        {
            e.ToTable("Cierres", "dbo", t => t.ExcludeFromMigrations());

            e.HasKey(c => c.Id).HasName("PK_Cierres");

            e.Property(c => c.Id).HasColumnName("Id").UseIdentityColumn();
            e.Property(c => c.FechaApertura).HasColumnName("FechaApertura").HasColumnType("datetime");
            e.Property(c => c.FechaCierre).HasColumnName("FechaCierre").HasColumnType("datetime");
            e.Property(c => c.Cerrado).HasColumnName("Cerrado");
            e.Property(c => c.Activo).HasColumnName("Activo");
        });
    }
}
