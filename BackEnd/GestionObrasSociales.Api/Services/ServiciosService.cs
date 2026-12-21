using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class ServiciosService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public ServiciosService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Listado paginado, ordenado por servicio y consultorio. La búsqueda mira el servicio, el consultorio y
    /// el profesional; idConsultorio filtra por consultorio.
    /// </summary>
    public async Task<PaginaDto<ServicioDto>> ListarAsync(
        string? busqueda, int? idConsultorio, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Servicios.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(s =>
                (s.Nombre != null && s.Nombre.Contains(busqueda)) ||
                (s.Consultorio != null && s.Consultorio.Nombre != null && s.Consultorio.Nombre.Contains(busqueda)) ||
                (s.Consultorio != null && s.Consultorio.Profesional != null && s.Consultorio.Profesional.Contains(busqueda)));
        }

        if (idConsultorio is not null)
        {
            consulta = consulta.Where(s => s.IdConsultorio == idConsultorio);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(consulta
                .OrderBy(s => s.Nombre)
                .ThenBy(s => s.Consultorio != null ? s.Consultorio.Nombre : null)
                .ThenBy(s => s.Id)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<ServicioDto>(elementos, total, pagina, tamanioPagina);
    }

    public async Task<ServicioDto?> ObtenerAsync(int idServicio, CancellationToken ct) =>
        await ADto(_db.Servicios.AsNoTracking().Where(s => s.Id == idServicio)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<ServicioDto>> CrearAsync(ServicioDatosDto datos, CancellationToken ct)
    {
        var servicio = new Servicio();
        var error = await CompletarAsync(servicio, datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        _db.Servicios.Add(servicio);
        await _db.SaveChangesAsync(ct);

        return new Resultado<ServicioDto>(ResultadoOperacion.Ok, await ObtenerAsync(servicio.Id, ct));
    }

    public async Task<Resultado<ServicioDto>> ActualizarAsync(int idServicio, ServicioDatosDto datos, CancellationToken ct)
    {
        var servicio = await _db.Servicios.FirstOrDefaultAsync(s => s.Id == idServicio, ct);
        if (servicio is null)
        {
            return new Resultado<ServicioDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await CompletarAsync(servicio, datos, idServicio, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<ServicioDto>(ResultadoOperacion.Ok, await ObtenerAsync(servicio.Id, ct));
    }

    /// <summary>Por ahora ninguna otra tabla usa los servicios, así que la baja no tiene restricciones.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idServicio, CancellationToken ct)
    {
        var servicio = await _db.Servicios.FirstOrDefaultAsync(s => s.Id == idServicio, ct);
        if (servicio is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        _db.Servicios.Remove(servicio);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>
    /// Valida y copia los datos en el servicio: el consultorio tiene que existir (Servicios no tiene clave
    /// foránea a Consultorios, por eso se verifica a mano) y no se repite el mismo servicio en el mismo
    /// consultorio. Calcula el total y pone la fecha de actualización en el día de hoy.
    /// </summary>
    private async Task<Resultado<ServicioDto>?> CompletarAsync(
        Servicio servicio, ServicioDatosDto datos, int? idActual, CancellationToken ct)
    {
        var nombre = datos.Servicio.Trim();
        var idConsultorio = datos.IdConsultorio!.Value;

        var consultorio = await _db.Consultorios.AsNoTracking()
            .Where(c => c.Id == idConsultorio)
            .Select(c => new { c.Nombre })
            .FirstOrDefaultAsync(ct);
        if (consultorio is null)
        {
            return new Resultado<ServicioDto>(ResultadoOperacion.DatosInvalidos, Detalle: "El consultorio elegido no existe.");
        }

        // La columna usa una intercalación que no distingue mayúsculas, así que la comparación tampoco.
        if (await _db.Servicios.AnyAsync(s => s.Nombre == nombre && s.IdConsultorio == idConsultorio && s.Id != idActual, ct))
        {
            return new Resultado<ServicioDto>(
                ResultadoOperacion.YaExiste,
                Detalle: $"El consultorio \"{consultorio.Nombre}\" ya tiene un servicio llamado \"{nombre}\".");
        }

        var importe = Math.Round(datos.Importe!.Value, 2);
        var cantidad = datos.Cantidad!.Value;

        servicio.Nombre = nombre;
        servicio.IdConsultorio = idConsultorio;
        servicio.Importe = importe;
        servicio.Cantidad = cantidad;
        servicio.Total = Math.Round(importe * cantidad, 2);
        servicio.Actualizacion = DateOnly.FromDateTime(DateTime.Today);
        return null;
    }

    private static IQueryable<ServicioDto> ADto(IQueryable<Servicio> consulta) =>
        consulta.Select(s => new ServicioDto(
            s.Id,
            s.Nombre,
            s.IdConsultorio,
            s.Consultorio != null ? s.Consultorio.Nombre : null,
            s.Consultorio != null ? s.Consultorio.Profesional : null,
            s.Importe,
            s.Cantidad,
            s.Total,
            s.Actualizacion));
}
