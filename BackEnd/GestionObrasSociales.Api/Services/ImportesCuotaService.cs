using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class ImportesCuotaService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public ImportesCuotaService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>Listado paginado, del período más reciente al más viejo; filtra por suscripción y por año.</summary>
    public async Task<PaginaDto<ImporteCuotaDto>> ListarAsync(
        string? suscripcion, int? anio, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.ImportesCuota.AsNoTracking();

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

        return new PaginaDto<ImporteCuotaDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>Años que tienen importes cargados, del más reciente al más viejo (para el filtro).</summary>
    public async Task<IReadOnlyList<int>> ListarAniosAsync(CancellationToken ct) =>
        await _db.ImportesCuota.AsNoTracking()
            .Where(i => i.PeriodoAnio != null)
            .Select(i => i.PeriodoAnio!.Value)
            .Distinct()
            .OrderByDescending(a => a)
            .ToListAsync(ct);

    public async Task<ImporteCuotaDto?> ObtenerAsync(int idImporteCuota, CancellationToken ct)
    {
        var importe = await _db.ImportesCuota.AsNoTracking().FirstOrDefaultAsync(i => i.Id == idImporteCuota, ct);
        return importe is null ? null : ADto(importe);
    }

    public async Task<Resultado<ImporteCuotaDto>> CrearAsync(ImporteCuotaDatosDto datos, CancellationToken ct)
    {
        var importe = new ImporteCuota();
        var error = await CompletarAsync(importe, datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        _db.ImportesCuota.Add(importe);
        await _db.SaveChangesAsync(ct);

        return new Resultado<ImporteCuotaDto>(ResultadoOperacion.Ok, ADto(importe));
    }

    public async Task<Resultado<ImporteCuotaDto>> ActualizarAsync(int idImporteCuota, ImporteCuotaDatosDto datos, CancellationToken ct)
    {
        var importe = await _db.ImportesCuota.FirstOrDefaultAsync(i => i.Id == idImporteCuota, ct);
        if (importe is null)
        {
            return new Resultado<ImporteCuotaDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await CompletarAsync(importe, datos, idImporteCuota, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<ImporteCuotaDto>(ResultadoOperacion.Ok, ADto(importe));
    }

    /// <summary>Por ahora ninguna otra tabla usa los importes de cuota, así que la baja no tiene restricciones.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idImporteCuota, CancellationToken ct)
    {
        var importe = await _db.ImportesCuota.FirstOrDefaultAsync(i => i.Id == idImporteCuota, ct);
        if (importe is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        _db.ImportesCuota.Remove(importe);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>Valida y copia los datos: no puede haber dos importes de la misma suscripción para el mismo período.</summary>
    private async Task<Resultado<ImporteCuotaDto>?> CompletarAsync(
        ImporteCuota importe, ImporteCuotaDatosDto datos, int? idActual, CancellationToken ct)
    {
        var suscripcion = Suscripciones.Todas.First(s => s == datos.Suscripcion);
        var anio = datos.PeriodoAnio!.Value;
        var mes = datos.PeriodoMes!.Value;

        if (await _db.ImportesCuota.AnyAsync(i =>
                i.Suscripcion == suscripcion && i.PeriodoAnio == anio && i.PeriodoMes == mes && i.Id != idActual, ct))
        {
            return new Resultado<ImporteCuotaDto>(
                ResultadoOperacion.YaExiste,
                Detalle: $"Ya hay un importe de {Suscripciones.Descripcion(suscripcion)} para {Meses.Nombre(mes)}/{anio}. Modificá ese.");
        }

        importe.Suscripcion = suscripcion;
        importe.PeriodoAnio = anio;
        importe.PeriodoMes = mes;
        importe.Importe = Math.Round(datos.Importe!.Value, 2);
        return null;
    }

    private static ImporteCuotaDto ADto(ImporteCuota i) => new(
        i.Id,
        i.Suscripcion,
        Suscripciones.Descripcion(i.Suscripcion),
        i.PeriodoAnio,
        i.PeriodoMes,
        i.Importe);
}
