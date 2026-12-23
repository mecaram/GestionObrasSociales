using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class MetodosPagoService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public MetodosPagoService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<MetodoPagoDto>> ListarAsync(string? busqueda, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.MetodosPago.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(m => m.Nombre != null && m.Nombre.Contains(busqueda));
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<MetodoPagoDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<MetodoPago> Ordenar(IQueryable<MetodoPago> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(m => m.Nombre, descendente),
            _ => consulta.OrderBy(m => m.Nombre),
        })
        .ThenBy(m => m.Nombre).ThenBy(m => m.Id);

    /// <summary>Todos los métodos de pago, para listas desplegables.</summary>
    public async Task<IReadOnlyList<MetodoPagoDto>> ListarTodosAsync(CancellationToken ct) =>
        await ADto(_db.MetodosPago.AsNoTracking().OrderBy(m => m.Nombre)).ToListAsync(ct);

    public async Task<MetodoPagoDto?> ObtenerAsync(int idMetodoPago, CancellationToken ct) =>
        await ADto(_db.MetodosPago.AsNoTracking().Where(m => m.Id == idMetodoPago)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<MetodoPagoDto>> CrearAsync(MetodoPagoDatosDto datos, CancellationToken ct)
    {
        var nombre = datos.Nombre.Trim();
        if (await ExisteNombreAsync(nombre, idActual: null, ct))
        {
            return NombreRepetido(nombre);
        }

        var metodo = new MetodoPago { Nombre = nombre };
        _db.MetodosPago.Add(metodo);
        await _db.SaveChangesAsync(ct);

        return new Resultado<MetodoPagoDto>(ResultadoOperacion.Ok, new MetodoPagoDto(metodo.Id, metodo.Nombre));
    }

    public async Task<Resultado<MetodoPagoDto>> ActualizarAsync(int idMetodoPago, MetodoPagoDatosDto datos, CancellationToken ct)
    {
        var metodo = await _db.MetodosPago.FirstOrDefaultAsync(m => m.Id == idMetodoPago, ct);
        if (metodo is null)
        {
            return new Resultado<MetodoPagoDto>(ResultadoOperacion.NoEncontrado);
        }

        var nombre = datos.Nombre.Trim();
        if (await ExisteNombreAsync(nombre, idMetodoPago, ct))
        {
            return NombreRepetido(nombre);
        }

        metodo.Nombre = nombre;
        await _db.SaveChangesAsync(ct);

        return new Resultado<MetodoPagoDto>(ResultadoOperacion.Ok, new MetodoPagoDto(metodo.Id, metodo.Nombre));
    }

    /// <summary>La baja se rechaza si algún detalle de liquidación o gasto compartido usa el método de pago.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idMetodoPago, CancellationToken ct)
    {
        var metodo = await _db.MetodosPago.FirstOrDefaultAsync(m => m.Id == idMetodoPago, ct);
        if (metodo is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        // LiquidacionesDetalle y GastosCompartidos no tienen clave foránea a MetodosDePago, por eso se verifica a mano.
        if (await _db.LiquidacionesDetalle.AnyAsync(d => d.IdMetodoPago == idMetodoPago, ct) ||
            await _db.GastosCompartidos.AnyAsync(g => g.IdMetodoPago == idMetodoPago, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.MetodosPago.Remove(metodo);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>La columna usa una intercalación que no distingue mayúsculas, así que la comparación tampoco.</summary>
    private Task<bool> ExisteNombreAsync(string nombre, int? idActual, CancellationToken ct) =>
        _db.MetodosPago.AnyAsync(m => m.Nombre == nombre && m.Id != idActual, ct);

    private static Resultado<MetodoPagoDto> NombreRepetido(string nombre) =>
        new(ResultadoOperacion.YaExiste, Detalle: $"Ya existe un método de pago llamado \"{nombre}\".");

    private static IQueryable<MetodoPagoDto> ADto(IQueryable<MetodoPago> consulta) =>
        consulta.Select(m => new MetodoPagoDto(m.Id, m.Nombre));
}
