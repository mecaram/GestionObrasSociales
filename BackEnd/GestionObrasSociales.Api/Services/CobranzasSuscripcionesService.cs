using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class CobranzasSuscripcionesService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;
    private readonly CierresService _cierres;

    public CobranzasSuscripcionesService(AppDbContext db, CierresService cierres)
    {
        _db = db;
        _cierres = cierres;
    }

    /// <summary>
    /// Listado paginado, de la cobranza más reciente a la más vieja. La búsqueda es por documento (si son dígitos) o
    /// por nombre del beneficiario (cada palabra, en cualquier orden); filtra por suscripción y por año del período.
    /// </summary>
    public async Task<PaginaDto<CobranzaSuscripcionDto>> ListarAsync(
        string? busqueda, string? suscripcion, int? anio, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.CobranzasSuscripciones.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            if (busqueda.All(char.IsDigit))
            {
                consulta = consulta.Where(c => c.Beneficiario != null && c.Beneficiario.NroDoc.StartsWith(busqueda));
            }
            else
            {
                foreach (var palabra in busqueda.Split(' ', StringSplitOptions.RemoveEmptyEntries))
                {
                    consulta = consulta.Where(c =>
                        c.Beneficiario != null && c.Beneficiario.Nombre != null && c.Beneficiario.Nombre.Contains(palabra));
                }
            }
        }

        suscripcion = suscripcion?.Trim();
        if (!string.IsNullOrEmpty(suscripcion))
        {
            consulta = consulta.Where(c => c.ImporteSuscripcion != null && c.ImporteSuscripcion.Suscripcion == suscripcion);
        }

        if (anio is not null)
        {
            consulta = consulta.Where(c => c.ImporteSuscripcion != null && c.ImporteSuscripcion.PeriodoAnio == anio);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await Incluir(consulta)
            .OrderByDescending(c => c.FechaCobranza).ThenByDescending(c => c.Id)
            .Skip((pagina - 1) * tamanioPagina)
            .Take(tamanioPagina)
            .ToListAsync(ct);

        return new PaginaDto<CobranzaSuscripcionDto>(elementos.Select(ADto).ToList(), total, pagina, tamanioPagina);
    }

    public async Task<CobranzaSuscripcionDto?> ObtenerAsync(int idCobranza, CancellationToken ct)
    {
        var cobranza = await Incluir(_db.CobranzasSuscripciones.AsNoTracking()).FirstOrDefaultAsync(c => c.Id == idCobranza, ct);
        return cobranza is null ? null : ADto(cobranza);
    }

    public async Task<Resultado<CobranzaSuscripcionDto>> CrearAsync(CobranzaSuscripcionDatosDto datos, CancellationToken ct)
    {
        var cobranza = new CobranzaSuscripcion();
        var error = await CompletarAsync(cobranza, datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        _db.CobranzasSuscripciones.Add(cobranza);
        await _db.SaveChangesAsync(ct);

        return new Resultado<CobranzaSuscripcionDto>(ResultadoOperacion.Ok, await ObtenerAsync(cobranza.Id, ct));
    }

    public async Task<Resultado<CobranzaSuscripcionDto>> ActualizarAsync(
        int idCobranza, CobranzaSuscripcionDatosDto datos, CancellationToken ct)
    {
        var cobranza = await _db.CobranzasSuscripciones.FirstOrDefaultAsync(c => c.Id == idCobranza, ct);
        if (cobranza is null)
        {
            return new Resultado<CobranzaSuscripcionDto>(ResultadoOperacion.NoEncontrado);
        }

        if (await CierreCerradoAsync(cobranza, ct))
        {
            return new Resultado<CobranzaSuscripcionDto>(
                ResultadoOperacion.CierreCerrado,
                Detalle: $"La cobranza pertenece al cierre N.º {cobranza.IdCierre}, que está cerrado. No se puede modificar.");
        }

        var error = await CompletarAsync(cobranza, datos, idCobranza, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<CobranzaSuscripcionDto>(ResultadoOperacion.Ok, await ObtenerAsync(idCobranza, ct));
    }

    /// <summary>La baja se rechaza si el cierre de la cobranza está cerrado.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idCobranza, CancellationToken ct)
    {
        var cobranza = await _db.CobranzasSuscripciones.FirstOrDefaultAsync(c => c.Id == idCobranza, ct);
        if (cobranza is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await CierreCerradoAsync(cobranza, ct))
        {
            return ResultadoOperacion.CierreCerrado;
        }

        _db.CobranzasSuscripciones.Remove(cobranza);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    private Task<bool> CierreCerradoAsync(CobranzaSuscripcion cobranza, CancellationToken ct) =>
        _db.Cierres.AnyAsync(c => c.Id == cobranza.IdCierre && c.Cerrado == true, ct);

    /// <summary>
    /// Valida y copia los datos: beneficiario e importe de suscripción tienen que existir (no hay claves foráneas en
    /// la base, por eso se verifica a mano) y no se cobra dos veces la misma suscripción y período al mismo
    /// beneficiario. Si la cobranza no tiene cierre le asigna el activo; al modificar conserva el suyo.
    /// </summary>
    private async Task<Resultado<CobranzaSuscripcionDto>?> CompletarAsync(
        CobranzaSuscripcion cobranza, CobranzaSuscripcionDatosDto datos, int? idActual, CancellationToken ct)
    {
        var beneficiario = await _db.Beneficiarios.AsNoTracking().FirstOrDefaultAsync(b => b.Id == datos.IdBeneficiario, ct);
        if (beneficiario is null)
        {
            return new Resultado<CobranzaSuscripcionDto>(ResultadoOperacion.DatosInvalidos, Detalle: "El beneficiario elegido no existe.");
        }

        var importe = await _db.ImportesSuscripciones.AsNoTracking().FirstOrDefaultAsync(i => i.Id == datos.IdImporteSuscripcion, ct);
        if (importe is null)
        {
            return new Resultado<CobranzaSuscripcionDto>(
                ResultadoOperacion.DatosInvalidos, Detalle: "El importe de suscripción elegido no existe.");
        }

        if (await _db.CobranzasSuscripciones.AnyAsync(c =>
                c.IdBeneficiario == beneficiario.Id && c.IdImporteSuscripcion == importe.Id && c.Id != idActual, ct))
        {
            return new Resultado<CobranzaSuscripcionDto>(
                ResultadoOperacion.YaExiste,
                Detalle: $"{beneficiario.Nombre ?? beneficiario.NroDoc} ya tiene cobrado {Suscripciones.Descripcion(importe.Suscripcion)} de {Meses.Nombre(importe.PeriodoMes ?? 0)}/{importe.PeriodoAnio}.");
        }

        if (cobranza.IdCierre is null)
        {
            var cierre = await _cierres.ObtenerActivoAsync(ct);
            if (cierre.Estado != ResultadoOperacion.Ok)
            {
                return new Resultado<CobranzaSuscripcionDto>(cierre.Estado, Detalle: $"No se puede guardar la cobranza. {cierre.Detalle}");
            }

            cobranza.IdCierre = cierre.Valor!.IdCierre;
        }

        cobranza.FechaCobranza = datos.FechaCobranza!.Value.ToDateTime(TimeOnly.MinValue);
        cobranza.IdBeneficiario = beneficiario.Id;
        cobranza.IdImporteSuscripcion = importe.Id;
        cobranza.Importe = Math.Round(datos.Importe!.Value, 2);
        return null;
    }

    private static IQueryable<CobranzaSuscripcion> Incluir(IQueryable<CobranzaSuscripcion> consulta) =>
        consulta.Include(c => c.Beneficiario).Include(c => c.ImporteSuscripcion).Include(c => c.Cierre);

    private static CobranzaSuscripcionDto ADto(CobranzaSuscripcion c) => new(
        c.Id,
        c.FechaCobranza is null ? null : DateOnly.FromDateTime(c.FechaCobranza.Value),
        c.IdBeneficiario,
        c.Beneficiario?.Nombre,
        c.Beneficiario?.NroDoc,
        c.IdImporteSuscripcion,
        c.ImporteSuscripcion?.Suscripcion,
        Suscripciones.Descripcion(c.ImporteSuscripcion?.Suscripcion),
        c.ImporteSuscripcion?.PeriodoAnio,
        c.ImporteSuscripcion?.PeriodoMes,
        c.Importe,
        c.IdCierre,
        c.Cierre?.FechaApertura,
        c.Cierre?.Cerrado == true);
}
