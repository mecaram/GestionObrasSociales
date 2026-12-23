using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class ImportesSuscripcionesService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public ImportesSuscripcionesService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>Listado paginado, del período más reciente al más viejo; filtra por suscripción y por año.</summary>
    public async Task<PaginaDto<ImporteSuscripcionDto>> ListarAsync(
        string? suscripcion, int? anio, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.ImportesSuscripciones.AsNoTracking();

        suscripcion = suscripcion?.Trim();
        if (!string.IsNullOrEmpty(suscripcion))
        {
            consulta = consulta.Where(i => i.Suscripcion == suscripcion);
        }

        if (anio is not null)
        {
            consulta = consulta.Where(i => i.PeriodoAnio == anio);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = (await consulta
                .OrderByDescending(i => i.PeriodoAnio).ThenByDescending(i => i.PeriodoMes)
                .ThenBy(i => i.Suscripcion).ThenBy(i => i.Id)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina)
                .ToListAsync(ct))
            .Select(ADto)
            .ToList();

        return new PaginaDto<ImporteSuscripcionDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>Años que tienen importes cargados, del más reciente al más viejo (para el filtro).</summary>
    public async Task<IReadOnlyList<int>> ListarAniosAsync(CancellationToken ct) =>
        await _db.ImportesSuscripciones.AsNoTracking()
            .Where(i => i.PeriodoAnio != null)
            .Select(i => i.PeriodoAnio!.Value)
            .Distinct()
            .OrderByDescending(a => a)
            .ToListAsync(ct);

    /// <summary>Todos los importes, del período más reciente al más viejo (para elegir qué se cobra).</summary>
    public async Task<IReadOnlyList<ImporteSuscripcionDto>> ListarTodosAsync(CancellationToken ct) =>
        (await _db.ImportesSuscripciones.AsNoTracking()
            .OrderByDescending(i => i.PeriodoAnio).ThenByDescending(i => i.PeriodoMes).ThenBy(i => i.Suscripcion)
            .ToListAsync(ct))
        .Select(ADto)
        .ToList();

    public async Task<ImporteSuscripcionDto?> ObtenerAsync(int idImporteSuscripcion, CancellationToken ct)
    {
        var importe = await _db.ImportesSuscripciones.AsNoTracking().FirstOrDefaultAsync(i => i.Id == idImporteSuscripcion, ct);
        return importe is null ? null : ADto(importe);
    }

    public async Task<Resultado<ImporteSuscripcionDto>> CrearAsync(ImporteSuscripcionDatosDto datos, CancellationToken ct)
    {
        var importe = new ImporteSuscripcion();
        var error = await CompletarAsync(importe, datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        _db.ImportesSuscripciones.Add(importe);
        await _db.SaveChangesAsync(ct);

        return new Resultado<ImporteSuscripcionDto>(ResultadoOperacion.Ok, ADto(importe));
    }

    public async Task<Resultado<ImporteSuscripcionDto>> ActualizarAsync(int idImporteSuscripcion, ImporteSuscripcionDatosDto datos, CancellationToken ct)
    {
        var importe = await _db.ImportesSuscripciones.FirstOrDefaultAsync(i => i.Id == idImporteSuscripcion, ct);
        if (importe is null)
        {
            return new Resultado<ImporteSuscripcionDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await CompletarAsync(importe, datos, idImporteSuscripcion, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<ImporteSuscripcionDto>(ResultadoOperacion.Ok, ADto(importe));
    }

    /// <summary>La baja se rechaza si hay cobranzas con ese importe.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idImporteSuscripcion, CancellationToken ct)
    {
        var importe = await _db.ImportesSuscripciones.FirstOrDefaultAsync(i => i.Id == idImporteSuscripcion, ct);
        if (importe is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        // CobranzasSuscripciones no tiene clave foránea, por eso se verifica a mano.
        if (await _db.CobranzasSuscripciones.AnyAsync(c => c.IdImporteSuscripcion == idImporteSuscripcion, ct))
        {
            return ResultadoOperacion.TieneCobranzas;
        }

        _db.ImportesSuscripciones.Remove(importe);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>Valida y copia los datos: no puede haber dos importes de la misma suscripción para el mismo período.</summary>
    private async Task<Resultado<ImporteSuscripcionDto>?> CompletarAsync(
        ImporteSuscripcion importe, ImporteSuscripcionDatosDto datos, int? idActual, CancellationToken ct)
    {
        var suscripcion = Suscripciones.Todas.First(s => s == datos.Suscripcion);
        var anio = datos.PeriodoAnio!.Value;
        var mes = datos.PeriodoMes!.Value;

        if (await _db.ImportesSuscripciones.AnyAsync(i =>
                i.Suscripcion == suscripcion && i.PeriodoAnio == anio && i.PeriodoMes == mes && i.Id != idActual, ct))
        {
            return new Resultado<ImporteSuscripcionDto>(
                ResultadoOperacion.YaExiste,
                Detalle: $"Ya hay un importe de {Suscripciones.Descripcion(suscripcion)} para {Meses.Nombre(mes)}/{anio}. Modificá ese.");
        }

        importe.Suscripcion = suscripcion;
        importe.PeriodoAnio = anio;
        importe.PeriodoMes = mes;
        importe.Importe = Math.Round(datos.Importe!.Value, 2);
        return null;
    }

    private static ImporteSuscripcionDto ADto(ImporteSuscripcion i) => new(
        i.Id,
        i.Suscripcion,
        Suscripciones.Descripcion(i.Suscripcion),
        i.PeriodoAnio,
        i.PeriodoMes,
        i.Importe);
}
