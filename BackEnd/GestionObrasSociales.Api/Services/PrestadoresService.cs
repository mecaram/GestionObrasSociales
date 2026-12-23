using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class PrestadoresService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public PrestadoresService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>"busqueda" filtra por CUIT si son dígitos o guiones, si no por nombre.</summary>
    public async Task<PaginaDto<PrestadorResumenDto>> ListarAsync(
        string? busqueda, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Prestadores.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            if (busqueda.All(c => char.IsAsciiDigit(c) || c == '-'))
            {
                // El CUIT se guarda con guiones: se compara sin ellos.
                var digitos = busqueda.Replace("-", string.Empty);
                consulta = consulta.Where(p => p.Cuit != null && p.Cuit.Replace("-", string.Empty).Contains(digitos));
            }
            else
            {
                consulta = consulta.Where(p => p.Nombre != null && p.Nombre.Contains(busqueda));
            }
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await AResumen(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<PrestadorResumenDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private IQueryable<Prestador> Ordenar(IQueryable<Prestador> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(p => p.Nombre, descendente),
            "cuit" => consulta.Por(p => p.Cuit, descendente),
            "liquidaciones" => consulta.Por(p => _db.Liquidaciones.Count(l => l.IdPrestador == p.Id), descendente),
            _ => consulta.OrderBy(p => p.Nombre),
        })
        .ThenBy(p => p.Nombre).ThenBy(p => p.Id);

    /// <summary>Todos los prestadores, para listas desplegables.</summary>
    public async Task<IReadOnlyList<PrestadorDto>> ListarTodosAsync(CancellationToken ct) =>
        await _db.Prestadores.AsNoTracking()
            .OrderBy(p => p.Nombre)
            .Select(p => new PrestadorDto(p.Id, p.Nombre, p.Cuit))
            .ToListAsync(ct);

    public async Task<PrestadorResumenDto?> ObtenerAsync(int idPrestador, CancellationToken ct) =>
        await AResumen(_db.Prestadores.AsNoTracking().Where(p => p.Id == idPrestador)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<PrestadorResumenDto>> CrearAsync(PrestadorDatosDto datos, CancellationToken ct)
    {
        var prestador = new Prestador();
        var error = await CopiarAsync(datos, prestador, ct);
        if (error is not null)
        {
            return error;
        }

        _db.Prestadores.Add(prestador);
        await _db.SaveChangesAsync(ct);

        return new Resultado<PrestadorResumenDto>(ResultadoOperacion.Ok, await ObtenerAsync(prestador.Id, ct));
    }

    public async Task<Resultado<PrestadorResumenDto>> ActualizarAsync(int idPrestador, PrestadorDatosDto datos, CancellationToken ct)
    {
        var prestador = await _db.Prestadores.FirstOrDefaultAsync(p => p.Id == idPrestador, ct);
        if (prestador is null)
        {
            return new Resultado<PrestadorResumenDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await CopiarAsync(datos, prestador, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);
        return new Resultado<PrestadorResumenDto>(ResultadoOperacion.Ok, await ObtenerAsync(idPrestador, ct));
    }

    public async Task<ResultadoOperacion> EliminarAsync(int idPrestador, CancellationToken ct)
    {
        var prestador = await _db.Prestadores.FirstOrDefaultAsync(p => p.Id == idPrestador, ct);
        if (prestador is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        // Liquidaciones no tiene clave foránea a Prestadores, por eso se verifica a mano.
        if (await _db.Liquidaciones.AnyAsync(l => l.IdPrestador == idPrestador, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Prestadores.Remove(prestador);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>Valida el CUIT (formato, dígito verificador y que no esté repetido) y copia los datos.</summary>
    private async Task<Resultado<PrestadorResumenDto>?> CopiarAsync(PrestadorDatosDto datos, Prestador destino, CancellationToken ct)
    {
        var cuit = Cuit.Normalizar(datos.Cuit);
        if (cuit is null)
        {
            return new Resultado<PrestadorResumenDto>(
                ResultadoOperacion.DatosInvalidos,
                Detalle: "El CUIT no es válido: deben ser 11 dígitos y el último tiene que coincidir con el dígito verificador.");
        }

        if (await _db.Prestadores.AnyAsync(p => p.Cuit == cuit && p.Id != destino.Id, ct))
        {
            return new Resultado<PrestadorResumenDto>(ResultadoOperacion.YaExiste, Detalle: $"Ya existe un prestador con el CUIT {cuit}.");
        }

        destino.Nombre = datos.Nombre.Trim();
        destino.Cuit = cuit;
        return null;
    }

    private IQueryable<PrestadorResumenDto> AResumen(IQueryable<Prestador> consulta) =>
        consulta.Select(p => new PrestadorResumenDto(
            p.Id,
            p.Nombre,
            p.Cuit,
            _db.Liquidaciones.Count(l => l.IdPrestador == p.Id)));
}
