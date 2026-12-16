using System.Data;
using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class BeneficiariosService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public BeneficiariosService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<BeneficiarioDto>> ListarAsync(
        string? busqueda, int? tipo, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Beneficiarios.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            // Solo dígitos: busca por documento (prefijo). Si no, por nombre (contiene).
            consulta = busqueda.All(char.IsDigit)
                ? consulta.Where(b => b.NroDoc.StartsWith(busqueda))
                : consulta.Where(b => b.Nombre != null && b.Nombre.Contains(busqueda));
        }

        if (tipo is not null)
        {
            consulta = consulta.Where(b => b.TipoBeneficiario == tipo);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await consulta
            .OrderBy(b => b.Nombre).ThenBy(b => b.NroDoc)
            .Skip((pagina - 1) * tamanioPagina)
            .Take(tamanioPagina)
            .ToListAsync(ct);

        return new PaginaDto<BeneficiarioDto>(elementos.Select(ADto).ToList(), total, pagina, tamanioPagina);
    }

    public async Task<BeneficiarioDto?> ObtenerAsync(string nroDoc, CancellationToken ct)
    {
        var beneficiario = await _db.Beneficiarios.AsNoTracking()
            .FirstOrDefaultAsync(b => b.NroDoc == nroDoc, ct);
        return beneficiario is null ? null : ADto(beneficiario);
    }

    public async Task<(ResultadoOperacion Resultado, BeneficiarioDto? Beneficiario)> CrearAsync(
        BeneficiarioCrearDto datos, CancellationToken ct)
    {
        var nroDoc = datos.NroDoc.Trim();
        if (await _db.Beneficiarios.AnyAsync(b => b.NroDoc == nroDoc, ct))
        {
            return (ResultadoOperacion.YaExiste, null);
        }

        var beneficiario = new Beneficiario { NroDoc = nroDoc };
        Copiar(datos, beneficiario);
        _db.Beneficiarios.Add(beneficiario);

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2627 or 2601 })
        {
            // Otro usuario lo dio de alta entre la verificación y el guardado.
            return (ResultadoOperacion.YaExiste, null);
        }

        return (ResultadoOperacion.Ok, ADto(beneficiario));
    }

    public async Task<(ResultadoOperacion Resultado, BeneficiarioDto? Beneficiario)> ActualizarAsync(
        string nroDoc, BeneficiarioDatosDto datos, CancellationToken ct)
    {
        var beneficiario = await _db.Beneficiarios.FirstOrDefaultAsync(b => b.NroDoc == nroDoc, ct);
        if (beneficiario is null)
        {
            return (ResultadoOperacion.NoEncontrado, null);
        }

        Copiar(datos, beneficiario);
        await _db.SaveChangesAsync(ct);
        return (ResultadoOperacion.Ok, ADto(beneficiario));
    }

    public async Task<ResultadoOperacion> EliminarAsync(string nroDoc, CancellationToken ct)
    {
        var beneficiario = await _db.Beneficiarios.FirstOrDefaultAsync(b => b.NroDoc == nroDoc, ct);
        if (beneficiario is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await TieneMovimientosAsync(nroDoc, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Beneficiarios.Remove(beneficiario);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>
    /// Indica si el documento figura en liquidaciones o pedidos de autorización.
    /// Esas tablas no tienen clave foránea a Beneficiarios, por eso se verifica a mano.
    /// </summary>
    private async Task<bool> TieneMovimientosAsync(string nroDoc, CancellationToken ct)
    {
        var parametro = new SqlParameter("@nroDoc", SqlDbType.VarChar, 10) { Value = nroDoc };

        var resultado = await _db.Database
            .SqlQueryRaw<int>(
                """
                SELECT CASE WHEN
                    EXISTS (SELECT 1 FROM dbo.LiquidacionesDetalle WHERE Lid_NroDoc = @nroDoc)
                    OR EXISTS (SELECT 1 FROM dbo.PedidosDeAutorizacionDetalle WHERE Pad_NroDoc = @nroDoc)
                    OR EXISTS (SELECT 1 FROM dbo.LiquidacionesOdontologicasDetalle WHERE Ldo_NroDoc = TRY_CAST(@nroDoc AS int))
                THEN 1 ELSE 0 END AS [Value]
                """,
                parametro)
            .SingleAsync(ct);

        return resultado == 1;
    }

    private static void Copiar(BeneficiarioDatosDto origen, Beneficiario destino)
    {
        destino.Nombre = Limpiar(origen.Nombre);
        destino.TipoDoc = Limpiar(origen.TipoDoc) ?? "DNI";
        destino.TipoBeneficiario = origen.TipoBeneficiario;
        destino.FechaNacimiento = origen.FechaNacimiento;
        destino.TelefonoFijo = Limpiar(origen.TelefonoFijo);
        destino.TelefonoCelular = Limpiar(origen.TelefonoCelular);
        destino.CorreoElectronico = Limpiar(origen.CorreoElectronico);
        destino.Modalidad = Limpiar(origen.Modalidad);
        destino.Titular = origen.Titular;
    }

    private static string? Limpiar(string? valor) =>
        string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();

    private static BeneficiarioDto ADto(Beneficiario b) => new(
        b.NroDoc,
        b.TipoDoc,
        b.Nombre,
        b.TipoBeneficiario,
        TiposBeneficiario.Descripcion(b.TipoBeneficiario),
        b.FechaNacimiento,
        b.TelefonoFijo,
        b.TelefonoCelular,
        b.CorreoElectronico,
        b.Modalidad,
        b.Titular);
}
