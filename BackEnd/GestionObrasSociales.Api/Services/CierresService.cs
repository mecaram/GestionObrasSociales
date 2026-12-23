using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

/// <summary>
/// Cierres. Hay uno solo activo a la vez: es el que se asigna a los gastos compartidos, las cobranzas
/// de suscripciones y los detalles de liquidaciones nuevos. Abrir uno cierra el que estaba activo; un cierre cerrado no se vuelve a abrir.
/// </summary>
public class CierresService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public CierresService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>Listado paginado, del más nuevo al más viejo.</summary>
    public async Task<PaginaDto<CierreDto>> ListarAsync(string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var total = await _db.Cierres.CountAsync(ct);
        var elementos = await ADto(Ordenar(_db.Cierres.AsNoTracking(), orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<CierreDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "numero" descendente.
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private IQueryable<Cierre> Ordenar(IQueryable<Cierre> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "numero" => consulta.Por(c => c.Id, descendente),
            "apertura" => consulta.Por(c => c.FechaApertura, descendente),
            "cierre" => consulta.Por(c => c.FechaCierre, descendente),
            "estado" => consulta.Por(c => c.Cerrado == true ? "Cerrado" : c.Activo == true ? "Activo" : "Inactivo", descendente),
            "gastos" => consulta.Por(c => _db.GastosCompartidos.Count(g => g.IdCierre == c.Id), descendente),
            "totalGastos" => consulta.Por(c => _db.GastosCompartidos.Where(g => g.IdCierre == c.Id).Sum(g => g.Importe) ?? 0, descendente),
            "cobranzas" => consulta.Por(c => _db.CobranzasSuscripciones.Count(s => s.IdCierre == c.Id), descendente),
            "totalCobranzas" => consulta.Por(c => _db.CobranzasSuscripciones.Where(s => s.IdCierre == c.Id).Sum(s => s.Importe) ?? 0, descendente),
            "detalles" => consulta.Por(c => _db.LiquidacionesDetalle.Count(d => d.IdCierre == c.Id), descendente),
            _ => consulta.OrderByDescending(c => c.Id),
        })
        .ThenByDescending(c => c.Id);

    /// <summary>
    /// Cierre activo y sin cerrar. Tiene que haber exactamente uno: si no hay ninguno o hay varios
    /// (la base no lo impide) devuelve DatosInvalidos con el motivo, para no asignar uno equivocado.
    /// </summary>
    public async Task<Resultado<CierreDto>> ObtenerActivoAsync(CancellationToken ct)
    {
        var activos = await ADto(_db.Cierres.AsNoTracking()
                .Where(c => c.Activo == true && c.Cerrado != true)
                .OrderBy(c => c.Id)
                .Take(2))
            .ToListAsync(ct);

        return activos.Count switch
        {
            1 => new Resultado<CierreDto>(ResultadoOperacion.Ok, activos[0]),
            0 => new Resultado<CierreDto>(ResultadoOperacion.DatosInvalidos, Detalle: "No hay un cierre activo."),
            _ => new Resultado<CierreDto>(ResultadoOperacion.DatosInvalidos, Detalle: "Hay más de un cierre activo. Tiene que quedar uno solo."),
        };
    }

    /// <summary>Abre un cierre, que pasa a ser el activo, y cierra el que estaba activo.</summary>
    public async Task<CierreDto> AbrirAsync(CancellationToken ct)
    {
        var ahora = DateTime.Now;
        foreach (var anterior in await _db.Cierres.Where(c => c.Activo == true).ToListAsync(ct))
        {
            Cerrar(anterior, ahora);
        }

        var cierre = new Cierre { FechaApertura = ahora, Cerrado = false, Activo = true };
        _db.Cierres.Add(cierre);
        await _db.SaveChangesAsync(ct);

        return await ADto(_db.Cierres.AsNoTracking().Where(c => c.Id == cierre.Id)).FirstAsync(ct);
    }

    /// <summary>Cierra un cierre abierto. No queda ninguno activo hasta que se abra otro.</summary>
    public async Task<Resultado<CierreDto>> CerrarAsync(int idCierre, CancellationToken ct)
    {
        var cierre = await _db.Cierres.FirstOrDefaultAsync(c => c.Id == idCierre, ct);
        if (cierre is null)
        {
            return new Resultado<CierreDto>(ResultadoOperacion.NoEncontrado);
        }

        if (cierre.Cerrado == true)
        {
            return new Resultado<CierreDto>(ResultadoOperacion.CierreCerrado, Detalle: $"El cierre N.º {idCierre} ya está cerrado.");
        }

        Cerrar(cierre, DateTime.Now);
        await _db.SaveChangesAsync(ct);

        return new Resultado<CierreDto>(
            ResultadoOperacion.Ok, await ADto(_db.Cierres.AsNoTracking().Where(c => c.Id == idCierre)).FirstAsync(ct));
    }

    private static void Cerrar(Cierre cierre, DateTime fecha)
    {
        cierre.Activo = false;
        if (cierre.Cerrado != true)
        {
            cierre.Cerrado = true;
            cierre.FechaCierre = fecha;
        }
    }

    private IQueryable<CierreDto> ADto(IQueryable<Cierre> consulta) =>
        consulta.Select(c => new CierreDto(
            c.Id,
            c.FechaApertura,
            c.FechaCierre,
            c.Cerrado == true,
            c.Activo == true,
            _db.GastosCompartidos.Count(g => g.IdCierre == c.Id),
            _db.GastosCompartidos.Where(g => g.IdCierre == c.Id).Sum(g => g.Importe) ?? 0,
            _db.LiquidacionesDetalle.Count(d => d.IdCierre == c.Id),
            _db.CobranzasSuscripciones.Count(s => s.IdCierre == c.Id),
            _db.CobranzasSuscripciones.Where(s => s.IdCierre == c.Id).Sum(s => s.Importe) ?? 0));
}
