using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class LocalidadesService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public LocalidadesService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<LocalidadDto>> ListarAsync(string? busqueda, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Localidades.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(l => l.Nombre != null && l.Nombre.Contains(busqueda));
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<LocalidadDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Localidad> Ordenar(IQueryable<Localidad> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(l => l.Nombre, descendente),
            _ => consulta.OrderBy(l => l.Nombre),
        })
        .ThenBy(l => l.Nombre).ThenBy(l => l.Id);

    /// <summary>Todas las localidades, para listas desplegables.</summary>
    public async Task<IReadOnlyList<LocalidadDto>> ListarTodasAsync(CancellationToken ct) =>
        await ADto(_db.Localidades.AsNoTracking().OrderBy(l => l.Nombre)).ToListAsync(ct);

    public async Task<LocalidadDto?> ObtenerAsync(int idLocalidad, CancellationToken ct) =>
        await ADto(_db.Localidades.AsNoTracking().Where(l => l.Id == idLocalidad)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<LocalidadDto>> CrearAsync(LocalidadDatosDto datos, CancellationToken ct)
    {
        var nombre = datos.Nombre.Trim();
        if (await ExisteNombreAsync(nombre, idActual: null, ct))
        {
            return NombreRepetido(nombre);
        }

        var localidad = new Localidad { Nombre = nombre };
        _db.Localidades.Add(localidad);
        await _db.SaveChangesAsync(ct);

        return new Resultado<LocalidadDto>(ResultadoOperacion.Ok, new LocalidadDto(localidad.Id, localidad.Nombre));
    }

    public async Task<Resultado<LocalidadDto>> ActualizarAsync(int idLocalidad, LocalidadDatosDto datos, CancellationToken ct)
    {
        var localidad = await _db.Localidades.FirstOrDefaultAsync(l => l.Id == idLocalidad, ct);
        if (localidad is null)
        {
            return new Resultado<LocalidadDto>(ResultadoOperacion.NoEncontrado);
        }

        var nombre = datos.Nombre.Trim();
        if (await ExisteNombreAsync(nombre, idLocalidad, ct))
        {
            return NombreRepetido(nombre);
        }

        localidad.Nombre = nombre;
        await _db.SaveChangesAsync(ct);

        return new Resultado<LocalidadDto>(ResultadoOperacion.Ok, new LocalidadDto(localidad.Id, localidad.Nombre));
    }

    /// <summary>La baja se rechaza si alguna empresa usa la localidad.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idLocalidad, CancellationToken ct)
    {
        var localidad = await _db.Localidades.FirstOrDefaultAsync(l => l.Id == idLocalidad, ct);
        if (localidad is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        // Empresas no tiene clave foránea a Localidades, por eso se verifica a mano.
        if (await _db.Empresas.AnyAsync(e => e.IdLocalidad == idLocalidad, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Localidades.Remove(localidad);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>La columna usa una intercalación que no distingue mayúsculas, así que la comparación tampoco.</summary>
    private Task<bool> ExisteNombreAsync(string nombre, int? idActual, CancellationToken ct) =>
        _db.Localidades.AnyAsync(l => l.Nombre == nombre && l.Id != idActual, ct);

    private static Resultado<LocalidadDto> NombreRepetido(string nombre) =>
        new(ResultadoOperacion.YaExiste, Detalle: $"Ya existe una localidad llamada \"{nombre}\".");

    private static IQueryable<LocalidadDto> ADto(IQueryable<Localidad> consulta) =>
        consulta.Select(l => new LocalidadDto(l.Id, l.Nombre));
}
