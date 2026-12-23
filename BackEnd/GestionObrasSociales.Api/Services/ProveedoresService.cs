using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class ProveedoresService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public ProveedoresService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<ProveedorDto>> ListarAsync(string? busqueda, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Proveedores.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(p => p.Nombre != null && p.Nombre.Contains(busqueda));
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<ProveedorDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Proveedor> Ordenar(IQueryable<Proveedor> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(p => p.Nombre, descendente),
            _ => consulta.OrderBy(p => p.Nombre),
        })
        .ThenBy(p => p.Nombre).ThenBy(p => p.Id);

    /// <summary>Todos los proveedores, para listas desplegables.</summary>
    public async Task<IReadOnlyList<ProveedorDto>> ListarTodosAsync(CancellationToken ct) =>
        await ADto(_db.Proveedores.AsNoTracking().OrderBy(p => p.Nombre)).ToListAsync(ct);

    public async Task<ProveedorDto?> ObtenerAsync(int idProveedor, CancellationToken ct) =>
        await ADto(_db.Proveedores.AsNoTracking().Where(p => p.Id == idProveedor)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<ProveedorDto>> CrearAsync(ProveedorDatosDto datos, CancellationToken ct)
    {
        var nombre = datos.Nombre.Trim();
        if (await ExisteNombreAsync(nombre, idActual: null, ct))
        {
            return NombreRepetido(nombre);
        }

        var proveedor = new Proveedor { Nombre = nombre };
        _db.Proveedores.Add(proveedor);
        await _db.SaveChangesAsync(ct);

        return new Resultado<ProveedorDto>(ResultadoOperacion.Ok, new ProveedorDto(proveedor.Id, proveedor.Nombre));
    }

    public async Task<Resultado<ProveedorDto>> ActualizarAsync(int idProveedor, ProveedorDatosDto datos, CancellationToken ct)
    {
        var proveedor = await _db.Proveedores.FirstOrDefaultAsync(p => p.Id == idProveedor, ct);
        if (proveedor is null)
        {
            return new Resultado<ProveedorDto>(ResultadoOperacion.NoEncontrado);
        }

        var nombre = datos.Nombre.Trim();
        if (await ExisteNombreAsync(nombre, idProveedor, ct))
        {
            return NombreRepetido(nombre);
        }

        proveedor.Nombre = nombre;
        await _db.SaveChangesAsync(ct);

        return new Resultado<ProveedorDto>(ResultadoOperacion.Ok, new ProveedorDto(proveedor.Id, proveedor.Nombre));
    }

    /// <summary>Por ahora ninguna otra tabla usa los proveedores, así que la baja no tiene restricciones.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idProveedor, CancellationToken ct)
    {
        var proveedor = await _db.Proveedores.FirstOrDefaultAsync(p => p.Id == idProveedor, ct);
        if (proveedor is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        _db.Proveedores.Remove(proveedor);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>La columna usa una intercalación que no distingue mayúsculas, así que la comparación tampoco.</summary>
    private Task<bool> ExisteNombreAsync(string nombre, int? idActual, CancellationToken ct) =>
        _db.Proveedores.AnyAsync(p => p.Nombre == nombre && p.Id != idActual, ct);

    private static Resultado<ProveedorDto> NombreRepetido(string nombre) =>
        new(ResultadoOperacion.YaExiste, Detalle: $"Ya existe un proveedor llamado \"{nombre}\".");

    private static IQueryable<ProveedorDto> ADto(IQueryable<Proveedor> consulta) =>
        consulta.Select(p => new ProveedorDto(p.Id, p.Nombre));
}
