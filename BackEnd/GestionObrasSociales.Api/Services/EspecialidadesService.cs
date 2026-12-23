using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class EspecialidadesService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public EspecialidadesService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<EspecialidadResumenDto>> ListarAsync(
        string? busqueda, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Especialidades.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(e => e.Nombre != null && e.Nombre.Contains(busqueda));
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await AResumen(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<EspecialidadResumenDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private IQueryable<Especialidad> Ordenar(IQueryable<Especialidad> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(e => e.Nombre, descendente),
            "medicos" => consulta.Por(e => _db.Medicos.Count(m => m.IdEspecialidad == e.Id), descendente),
            _ => consulta.OrderBy(e => e.Nombre),
        })
        .ThenBy(e => e.Nombre).ThenBy(e => e.Id);

    /// <summary>Todas las especialidades, para listas desplegables.</summary>
    public async Task<IReadOnlyList<EspecialidadDto>> ListarTodasAsync(CancellationToken ct) =>
        await _db.Especialidades.AsNoTracking()
            .OrderBy(e => e.Nombre)
            .Select(e => new EspecialidadDto(e.Id, e.Nombre))
            .ToListAsync(ct);

    public async Task<EspecialidadResumenDto?> ObtenerAsync(int idEspecialidad, CancellationToken ct) =>
        await AResumen(_db.Especialidades.AsNoTracking().Where(e => e.Id == idEspecialidad))
            .FirstOrDefaultAsync(ct);

    public async Task<Resultado<EspecialidadResumenDto>> CrearAsync(EspecialidadDatosDto datos, CancellationToken ct)
    {
        var nombre = datos.Nombre.Trim();
        if (await ExisteNombreAsync(nombre, idActual: null, ct))
        {
            return NombreRepetido(nombre);
        }

        var especialidad = new Especialidad { Nombre = nombre };
        _db.Especialidades.Add(especialidad);
        await _db.SaveChangesAsync(ct);

        return new Resultado<EspecialidadResumenDto>(
            ResultadoOperacion.Ok, new EspecialidadResumenDto(especialidad.Id, especialidad.Nombre, 0));
    }

    public async Task<Resultado<EspecialidadResumenDto>> ActualizarAsync(
        int idEspecialidad, EspecialidadDatosDto datos, CancellationToken ct)
    {
        var especialidad = await _db.Especialidades.FirstOrDefaultAsync(e => e.Id == idEspecialidad, ct);
        if (especialidad is null)
        {
            return new Resultado<EspecialidadResumenDto>(ResultadoOperacion.NoEncontrado);
        }

        var nombre = datos.Nombre.Trim();

        // La tabla ya tiene nombres repetidos: solo se controla si el nombre cambia,
        // para que esos registros se puedan seguir editando.
        var cambiaNombre = !string.Equals(especialidad.Nombre?.Trim(), nombre, StringComparison.OrdinalIgnoreCase);
        if (cambiaNombre && await ExisteNombreAsync(nombre, idEspecialidad, ct))
        {
            return NombreRepetido(nombre);
        }

        especialidad.Nombre = nombre;
        await _db.SaveChangesAsync(ct);

        return new Resultado<EspecialidadResumenDto>(ResultadoOperacion.Ok, await ObtenerAsync(idEspecialidad, ct));
    }

    public async Task<ResultadoOperacion> EliminarAsync(int idEspecialidad, CancellationToken ct)
    {
        var especialidad = await _db.Especialidades.FirstOrDefaultAsync(e => e.Id == idEspecialidad, ct);
        if (especialidad is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        // Medicos no tiene clave foránea a Especialidades, por eso se verifica a mano.
        if (await _db.Medicos.AnyAsync(m => m.IdEspecialidad == idEspecialidad, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Especialidades.Remove(especialidad);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>La columna usa una intercalación que no distingue mayúsculas, así que la comparación tampoco.</summary>
    private Task<bool> ExisteNombreAsync(string nombre, int? idActual, CancellationToken ct) =>
        _db.Especialidades.AnyAsync(e => e.Nombre == nombre && e.Id != idActual, ct);

    private static Resultado<EspecialidadResumenDto> NombreRepetido(string nombre) =>
        new(ResultadoOperacion.YaExiste, Detalle: $"Ya existe una especialidad llamada \"{nombre}\".");

    private IQueryable<EspecialidadResumenDto> AResumen(IQueryable<Especialidad> consulta) =>
        consulta.Select(e => new EspecialidadResumenDto(
            e.Id,
            e.Nombre,
            _db.Medicos.Count(m => m.IdEspecialidad == e.Id)));
}
