using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class CuentasService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public CuentasService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>Listado paginado, ordenado por grupo y cuenta. La búsqueda mira los dos campos; grupo filtra por grupo exacto.</summary>
    public async Task<PaginaDto<CuentaDto>> ListarAsync(
        string? busqueda, string? grupo, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Cuentas.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(c =>
                (c.Nombre != null && c.Nombre.Contains(busqueda)) ||
                (c.Grupo != null && c.Grupo.Contains(busqueda)));
        }

        grupo = grupo?.Trim();
        if (!string.IsNullOrEmpty(grupo))
        {
            consulta = consulta.Where(c => c.Grupo == grupo);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<CuentaDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "grupo".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Cuenta> Ordenar(IQueryable<Cuenta> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(c => c.Nombre, descendente),
            "grupo" => consulta.Por(c => c.Grupo, descendente),
            _ => consulta.OrderBy(c => c.Grupo),
        })
        .ThenBy(c => c.Grupo).ThenBy(c => c.Nombre).ThenBy(c => c.Id);

    /// <summary>Grupos ya usados, sin repetir y ordenados: para el filtro y las sugerencias del formulario.</summary>
    public async Task<IReadOnlyList<string>> ListarGruposAsync(CancellationToken ct) =>
        await _db.Cuentas.AsNoTracking()
            .Where(c => c.Grupo != null && c.Grupo != "")
            .Select(c => c.Grupo!)
            .Distinct()
            .OrderBy(g => g)
            .ToListAsync(ct);

    /// <summary>Todas las cuentas, para listas desplegables.</summary>
    public async Task<IReadOnlyList<CuentaDto>> ListarTodasAsync(CancellationToken ct) =>
        await ADto(_db.Cuentas.AsNoTracking().OrderBy(c => c.Grupo).ThenBy(c => c.Nombre)).ToListAsync(ct);

    public async Task<CuentaDto?> ObtenerAsync(int idCuenta, CancellationToken ct) =>
        await ADto(_db.Cuentas.AsNoTracking().Where(c => c.Id == idCuenta)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<CuentaDto>> CrearAsync(CuentaDatosDto datos, CancellationToken ct)
    {
        var (nombre, grupo) = Normalizar(datos);
        if (await ExisteAsync(nombre, grupo, idActual: null, ct))
        {
            return Repetida(nombre, grupo);
        }

        var cuenta = new Cuenta { Nombre = nombre, Grupo = grupo };
        _db.Cuentas.Add(cuenta);
        await _db.SaveChangesAsync(ct);

        return new Resultado<CuentaDto>(ResultadoOperacion.Ok, ADto(cuenta));
    }

    public async Task<Resultado<CuentaDto>> ActualizarAsync(int idCuenta, CuentaDatosDto datos, CancellationToken ct)
    {
        var cuenta = await _db.Cuentas.FirstOrDefaultAsync(c => c.Id == idCuenta, ct);
        if (cuenta is null)
        {
            return new Resultado<CuentaDto>(ResultadoOperacion.NoEncontrado);
        }

        var (nombre, grupo) = Normalizar(datos);
        if (await ExisteAsync(nombre, grupo, idCuenta, ct))
        {
            return Repetida(nombre, grupo);
        }

        cuenta.Nombre = nombre;
        cuenta.Grupo = grupo;
        await _db.SaveChangesAsync(ct);

        return new Resultado<CuentaDto>(ResultadoOperacion.Ok, ADto(cuenta));
    }

    /// <summary>La baja se rechaza si algún banco usa la cuenta.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idCuenta, CancellationToken ct)
    {
        var cuenta = await _db.Cuentas.FirstOrDefaultAsync(c => c.Id == idCuenta, ct);
        if (cuenta is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        // Bancos no tiene clave foránea a Cuentas, por eso se verifica a mano.
        if (await _db.Bancos.AnyAsync(b => b.IdCuenta == idCuenta, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Cuentas.Remove(cuenta);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>Recorta los espacios; el grupo vacío se guarda como NULL.</summary>
    private static (string Nombre, string? Grupo) Normalizar(CuentaDatosDto datos)
    {
        var grupo = datos.Grupo?.Trim();
        return (datos.Cuenta.Trim(), string.IsNullOrEmpty(grupo) ? null : grupo);
    }

    /// <summary>
    /// No se repite la misma cuenta en el mismo grupo. Las columnas usan una intercalación que no distingue
    /// mayúsculas, así que la comparación tampoco.
    /// </summary>
    private Task<bool> ExisteAsync(string nombre, string? grupo, int? idActual, CancellationToken ct) =>
        _db.Cuentas.AnyAsync(c => c.Nombre == nombre && c.Grupo == grupo && c.Id != idActual, ct);

    private static Resultado<CuentaDto> Repetida(string nombre, string? grupo) =>
        new(ResultadoOperacion.YaExiste, Detalle: grupo is null
            ? $"Ya existe la cuenta \"{nombre}\" sin grupo."
            : $"Ya existe la cuenta \"{nombre}\" en el grupo \"{grupo}\".");

    private static CuentaDto ADto(Cuenta c) => new(c.Id, c.Nombre, c.Grupo);

    private static IQueryable<CuentaDto> ADto(IQueryable<Cuenta> consulta) =>
        consulta.Select(c => new CuentaDto(c.Id, c.Nombre, c.Grupo));
}
