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

    /// <summary>
    /// Listado paginado; filtra por suscripción y por año. Ordena por "periodo", "suscripcion" o "importe"; si no se
    /// indica (o no es ninguno de esos), del período más reciente al más viejo.
    /// </summary>
    public async Task<PaginaDto<ImporteSuscripcionDto>> ListarAsync(
        string? suscripcion, int? anio, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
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
        var elementos = (await Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina)
                .ToListAsync(ct))
            .Select(ADto)
            .ToList();

        return new PaginaDto<ImporteSuscripcionDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>A igual suscripción o importe, del período más reciente al más viejo. El Id al final fija el orden entre páginas.</summary>
    private static IQueryable<ImporteSuscripcion> Ordenar(IQueryable<ImporteSuscripcion> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "periodo" => consulta.Por(i => i.PeriodoAnio * 12 + i.PeriodoMes, descendente),
            "suscripcion" => consulta.Por(i => i.Suscripcion, descendente),
            "importe" => consulta.Por(i => i.Importe, descendente),
            _ => consulta.OrderByDescending(i => i.PeriodoAnio * 12 + i.PeriodoMes),
        })
        .ThenByDescending(i => i.PeriodoAnio).ThenByDescending(i => i.PeriodoMes).ThenBy(i => i.Suscripcion).ThenBy(i => i.Id);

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

    /// <summary>
    /// Da de alta un importe por cada mes del rango, todos juntos: si alguno de los períodos ya tiene importe de esa
    /// suscripción no se genera ninguno.
    /// </summary>
    public async Task<Resultado<IReadOnlyList<ImporteSuscripcionDto>>> CrearRangoAsync(
        ImporteSuscripcionRangoDto datos, CancellationToken ct)
    {
        var suscripcion = Suscripciones.Todas.First(s => s == datos.Suscripcion);
        // Meses contados desde el año 0, para recorrer el rango aunque cruce de año.
        var desde = datos.AnioDesde!.Value * 12 + datos.MesDesde!.Value - 1;
        var hasta = datos.AnioHasta!.Value * 12 + datos.MesHasta!.Value - 1;

        var existentes = await _db.ImportesSuscripciones.AsNoTracking()
            .Where(i => i.Suscripcion == suscripcion
                && i.PeriodoAnio * 12 + i.PeriodoMes - 1 >= desde
                && i.PeriodoAnio * 12 + i.PeriodoMes - 1 <= hasta)
            .Select(i => new { i.PeriodoAnio, i.PeriodoMes })
            .Distinct()
            .ToListAsync(ct);
        if (existentes.Count > 0)
        {
            var periodos = string.Join(", ", existentes
                .OrderBy(e => e.PeriodoAnio).ThenBy(e => e.PeriodoMes)
                .Select(e => $"{Meses.Nombre(e.PeriodoMes!.Value)}/{e.PeriodoAnio}"));
            return new Resultado<IReadOnlyList<ImporteSuscripcionDto>>(
                ResultadoOperacion.YaExiste,
                Detalle: $"No se generó ningún importe: {Suscripciones.Descripcion(suscripcion)} ya tiene importe para {periodos}.");
        }

        var importes = Enumerable.Range(desde, hasta - desde + 1)
            .Select(p => new ImporteSuscripcion
            {
                Suscripcion = suscripcion,
                PeriodoAnio = p / 12,
                PeriodoMes = p % 12 + 1,
                Importe = Math.Round(datos.Importe!.Value, 2),
            })
            .ToList();

        // Un solo SaveChanges: se guardan todos o ninguno.
        _db.ImportesSuscripciones.AddRange(importes);
        await _db.SaveChangesAsync(ct);

        return new Resultado<IReadOnlyList<ImporteSuscripcionDto>>(ResultadoOperacion.Ok, importes.Select(ADto).ToList());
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

    internal static ImporteSuscripcionDto ADto(ImporteSuscripcion i) => new(
        i.Id,
        i.Suscripcion,
        Suscripciones.Descripcion(i.Suscripcion),
        i.PeriodoAnio,
        i.PeriodoMes,
        i.Importe);
}
