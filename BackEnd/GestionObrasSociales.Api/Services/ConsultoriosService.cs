using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class ConsultoriosService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public ConsultoriosService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>Listado paginado, ordenado por consultorio y profesional. La búsqueda mira los dos campos.</summary>
    public async Task<PaginaDto<ConsultorioDto>> ListarAsync(string? busqueda, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Consultorios.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(c =>
                (c.Nombre != null && c.Nombre.Contains(busqueda)) ||
                (c.Profesional != null && c.Profesional.Contains(busqueda)));
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<ConsultorioDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Consultorio> Ordenar(IQueryable<Consultorio> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(c => c.Nombre, descendente),
            "profesional" => consulta.Por(c => c.Profesional, descendente),
            "importe" => consulta.Por(c => c.Importe, descendente),
            _ => consulta.OrderBy(c => c.Nombre),
        })
        .ThenBy(c => c.Nombre).ThenBy(c => c.Profesional).ThenBy(c => c.Id);

    /// <summary>Todos los consultorios, para listas desplegables.</summary>
    public async Task<IReadOnlyList<ConsultorioDto>> ListarTodosAsync(CancellationToken ct) =>
        await ADto(_db.Consultorios.AsNoTracking().OrderBy(c => c.Nombre).ThenBy(c => c.Profesional)).ToListAsync(ct);

    public async Task<ConsultorioDto?> ObtenerAsync(int idConsultorio, CancellationToken ct) =>
        await ADto(_db.Consultorios.AsNoTracking().Where(c => c.Id == idConsultorio)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<ConsultorioDto>> CrearAsync(ConsultorioDatosDto datos, CancellationToken ct)
    {
        var (nombre, profesional) = Normalizar(datos);
        if (await ExisteAsync(nombre, profesional, idActual: null, ct))
        {
            return Repetido(nombre, profesional);
        }

        var consultorio = new Consultorio { Nombre = nombre, Profesional = profesional, Importe = Redondear(datos.Importe) };
        _db.Consultorios.Add(consultorio);
        await _db.SaveChangesAsync(ct);

        return new Resultado<ConsultorioDto>(ResultadoOperacion.Ok, ADto(consultorio));
    }

    public async Task<Resultado<ConsultorioDto>> ActualizarAsync(int idConsultorio, ConsultorioDatosDto datos, CancellationToken ct)
    {
        var consultorio = await _db.Consultorios.FirstOrDefaultAsync(c => c.Id == idConsultorio, ct);
        if (consultorio is null)
        {
            return new Resultado<ConsultorioDto>(ResultadoOperacion.NoEncontrado);
        }

        var (nombre, profesional) = Normalizar(datos);
        if (await ExisteAsync(nombre, profesional, idConsultorio, ct))
        {
            return Repetido(nombre, profesional);
        }

        consultorio.Nombre = nombre;
        consultorio.Profesional = profesional;
        consultorio.Importe = Redondear(datos.Importe);
        await _db.SaveChangesAsync(ct);

        return new Resultado<ConsultorioDto>(ResultadoOperacion.Ok, ADto(consultorio));
    }

    /// <summary>La baja se rechaza si algún servicio o gasto compartido usa el consultorio.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idConsultorio, CancellationToken ct)
    {
        var consultorio = await _db.Consultorios.FirstOrDefaultAsync(c => c.Id == idConsultorio, ct);
        if (consultorio is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        // Servicios y GastosCompartidos no tienen clave foránea a Consultorios, por eso se verifica a mano.
        if (await _db.Servicios.AnyAsync(s => s.IdConsultorio == idConsultorio, ct) ||
            await _db.GastosCompartidos.AnyAsync(g => g.IdConsultorio == idConsultorio, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Consultorios.Remove(consultorio);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>Recorta los espacios; el profesional vacío se guarda como NULL.</summary>
    private static (string Nombre, string? Profesional) Normalizar(ConsultorioDatosDto datos)
    {
        var profesional = datos.Profesional?.Trim();
        return (datos.Consultorio.Trim(), string.IsNullOrEmpty(profesional) ? null : profesional);
    }

    private static decimal? Redondear(decimal? importe) => importe is null ? null : Math.Round(importe.Value, 2);

    /// <summary>
    /// No se repite el mismo consultorio con el mismo profesional (un consultorio puede tener varios).
    /// Las columnas usan una intercalación que no distingue mayúsculas, así que la comparación tampoco.
    /// </summary>
    private Task<bool> ExisteAsync(string nombre, string? profesional, int? idActual, CancellationToken ct) =>
        _db.Consultorios.AnyAsync(c => c.Nombre == nombre && c.Profesional == profesional && c.Id != idActual, ct);

    private static Resultado<ConsultorioDto> Repetido(string nombre, string? profesional) =>
        new(ResultadoOperacion.YaExiste, Detalle: profesional is null
            ? $"Ya existe el consultorio \"{nombre}\" sin profesional."
            : $"Ya existe el consultorio \"{nombre}\" con el profesional \"{profesional}\".");

    private static ConsultorioDto ADto(Consultorio c) => new(c.Id, c.Nombre, c.Profesional, c.Importe);

    private static IQueryable<ConsultorioDto> ADto(IQueryable<Consultorio> consulta) =>
        consulta.Select(c => new ConsultorioDto(c.Id, c.Nombre, c.Profesional, c.Importe));
}
