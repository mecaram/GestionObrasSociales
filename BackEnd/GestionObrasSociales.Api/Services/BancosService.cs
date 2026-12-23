using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class BancosService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public BancosService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>Listado paginado, ordenado por banco y sucursal. La búsqueda mira banco, sucursal, número de cuenta y cuenta.</summary>
    public async Task<PaginaDto<BancoDto>> ListarAsync(string? busqueda, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Bancos.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(b =>
                (b.Nombre != null && b.Nombre.Contains(busqueda)) ||
                (b.Sucursal != null && b.Sucursal.Contains(busqueda)) ||
                (b.NroCuenta != null && b.NroCuenta.Contains(busqueda)) ||
                (b.Cuenta != null && b.Cuenta.Nombre != null && b.Cuenta.Nombre.Contains(busqueda)));
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<BancoDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Banco> Ordenar(IQueryable<Banco> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(b => b.Nombre, descendente),
            "sucursal" => consulta.Por(b => b.Sucursal, descendente),
            "nroCuenta" => consulta.Por(b => b.NroCuenta, descendente),
            "cuenta" => consulta.Por(b => b.Cuenta!.Nombre, descendente),
            _ => consulta.OrderBy(b => b.Nombre),
        })
        .ThenBy(b => b.Nombre).ThenBy(b => b.Sucursal).ThenBy(b => b.NroCuenta).ThenBy(b => b.Id);

    public async Task<BancoDto?> ObtenerAsync(int idBanco, CancellationToken ct) =>
        await ADto(_db.Bancos.AsNoTracking().Where(b => b.Id == idBanco)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<BancoDto>> CrearAsync(BancoDatosDto datos, CancellationToken ct)
    {
        var banco = new Banco();
        var error = await CompletarAsync(banco, datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        _db.Bancos.Add(banco);
        await _db.SaveChangesAsync(ct);

        return new Resultado<BancoDto>(ResultadoOperacion.Ok, await ObtenerAsync(banco.Id, ct));
    }

    public async Task<Resultado<BancoDto>> ActualizarAsync(int idBanco, BancoDatosDto datos, CancellationToken ct)
    {
        var banco = await _db.Bancos.FirstOrDefaultAsync(b => b.Id == idBanco, ct);
        if (banco is null)
        {
            return new Resultado<BancoDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await CompletarAsync(banco, datos, idBanco, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<BancoDto>(ResultadoOperacion.Ok, await ObtenerAsync(banco.Id, ct));
    }

    /// <summary>Por ahora ninguna otra tabla usa los bancos, así que la baja no tiene restricciones.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idBanco, CancellationToken ct)
    {
        var banco = await _db.Bancos.FirstOrDefaultAsync(b => b.Id == idBanco, ct);
        if (banco is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        _db.Bancos.Remove(banco);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>
    /// Valida y copia los datos: la cuenta, si se envía, tiene que existir (Bancos no tiene clave foránea a
    /// Cuentas, por eso se verifica a mano) y no se repite el mismo banco, sucursal y número de cuenta.
    /// Los textos vacíos se guardan como NULL.
    /// </summary>
    private async Task<Resultado<BancoDto>?> CompletarAsync(Banco banco, BancoDatosDto datos, int? idActual, CancellationToken ct)
    {
        var nombre = datos.Banco.Trim();
        var sucursal = Vacio(datos.Sucursal);
        var nroCuenta = Vacio(datos.NroCuenta);

        if (datos.IdCuenta is not null && !await _db.Cuentas.AnyAsync(c => c.Id == datos.IdCuenta, ct))
        {
            return new Resultado<BancoDto>(ResultadoOperacion.DatosInvalidos, Detalle: "La cuenta elegida no existe.");
        }

        // Las columnas usan una intercalación que no distingue mayúsculas, así que la comparación tampoco.
        if (await _db.Bancos.AnyAsync(b =>
                b.Nombre == nombre && b.Sucursal == sucursal && b.NroCuenta == nroCuenta && b.Id != idActual, ct))
        {
            return new Resultado<BancoDto>(
                ResultadoOperacion.YaExiste,
                Detalle: $"Ya existe el banco \"{nombre}\" con la misma sucursal y el mismo número de cuenta.");
        }

        banco.Nombre = nombre;
        banco.Sucursal = sucursal;
        banco.NroCuenta = nroCuenta;
        banco.IdCuenta = datos.IdCuenta;
        return null;
    }

    private static string? Vacio(string? texto)
    {
        var recortado = texto?.Trim();
        return string.IsNullOrEmpty(recortado) ? null : recortado;
    }

    private static IQueryable<BancoDto> ADto(IQueryable<Banco> consulta) =>
        consulta.Select(b => new BancoDto(
            b.Id,
            b.Nombre,
            b.Sucursal,
            b.NroCuenta,
            b.IdCuenta,
            b.Cuenta != null ? b.Cuenta.Nombre : null,
            b.Cuenta != null ? b.Cuenta.Grupo : null));
}
