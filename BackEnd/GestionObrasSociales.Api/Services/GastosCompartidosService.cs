using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class GastosCompartidosService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;
    private readonly CierresService _cierres;

    public GastosCompartidosService(AppDbContext db, CierresService cierres)
    {
        _db = db;
        _cierres = cierres;
    }

    /// <summary>Listado paginado, del período más reciente al más viejo; filtra por consultorio y por año.</summary>
    public async Task<PaginaDto<GastoCompartidoDto>> ListarAsync(
        int? idConsultorio, int? anio, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.GastosCompartidos.AsNoTracking();

        if (idConsultorio is not null)
        {
            consulta = consulta.Where(g => g.IdConsultorio == idConsultorio);
        }

        if (anio is not null)
        {
            consulta = consulta.Where(g => g.PeriodoAnio == anio);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<GastoCompartidoDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "periodo" descendente.
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<GastoCompartido> Ordenar(IQueryable<GastoCompartido> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "periodo" => consulta.Por(g => g.PeriodoAnio * 12 + g.PeriodoMes, descendente),
            "consultorio" => consulta.Por(g => g.Consultorio!.Nombre, descendente),
            "fechaCobranza" => consulta.Por(g => g.FechaCobranza, descendente),
            "metodoPago" => consulta.Por(g => g.MetodoPago!.Nombre, descendente),
            "importe" => consulta.Por(g => g.Importe, descendente),
            _ => consulta.OrderByDescending(g => g.PeriodoAnio * 12 + g.PeriodoMes),
        })
        .ThenByDescending(g => g.PeriodoAnio).ThenByDescending(g => g.PeriodoMes).ThenBy(g => g.Consultorio!.Nombre).ThenBy(g => g.Id);

    /// <summary>Años que tienen gastos cargados, del más reciente al más viejo (para el filtro).</summary>
    public async Task<IReadOnlyList<int>> ListarAniosAsync(CancellationToken ct) =>
        await _db.GastosCompartidos.AsNoTracking()
            .Where(g => g.PeriodoAnio != null)
            .Select(g => g.PeriodoAnio!.Value)
            .Distinct()
            .OrderByDescending(a => a)
            .ToListAsync(ct);

    public async Task<GastoCompartidoDto?> ObtenerAsync(int idGastoCompartido, CancellationToken ct) =>
        await ADto(_db.GastosCompartidos.AsNoTracking().Where(g => g.Id == idGastoCompartido)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<GastoCompartidoDto>> CrearAsync(GastoCompartidoDatosDto datos, CancellationToken ct)
    {
        var gasto = new GastoCompartido();
        var error = await CompletarAsync(gasto, datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        _db.GastosCompartidos.Add(gasto);
        await _db.SaveChangesAsync(ct);

        return new Resultado<GastoCompartidoDto>(ResultadoOperacion.Ok, await ObtenerAsync(gasto.Id, ct));
    }

    public async Task<Resultado<GastoCompartidoDto>> ActualizarAsync(
        int idGastoCompartido, GastoCompartidoDatosDto datos, CancellationToken ct)
    {
        var gasto = await _db.GastosCompartidos.FirstOrDefaultAsync(g => g.Id == idGastoCompartido, ct);
        if (gasto is null)
        {
            return new Resultado<GastoCompartidoDto>(ResultadoOperacion.NoEncontrado);
        }

        if (await CierreCerradoAsync(gasto, ct))
        {
            return new Resultado<GastoCompartidoDto>(
                ResultadoOperacion.CierreCerrado,
                Detalle: $"El gasto compartido pertenece al cierre N.º {gasto.IdCierre}, que está cerrado. No se puede modificar.");
        }

        var error = await CompletarAsync(gasto, datos, idGastoCompartido, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<GastoCompartidoDto>(ResultadoOperacion.Ok, await ObtenerAsync(gasto.Id, ct));
    }

    /// <summary>La baja se rechaza si el cierre del gasto está cerrado.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idGastoCompartido, CancellationToken ct)
    {
        var gasto = await _db.GastosCompartidos.FirstOrDefaultAsync(g => g.Id == idGastoCompartido, ct);
        if (gasto is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await CierreCerradoAsync(gasto, ct))
        {
            return ResultadoOperacion.CierreCerrado;
        }

        _db.GastosCompartidos.Remove(gasto);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    private Task<bool> CierreCerradoAsync(GastoCompartido gasto, CancellationToken ct) =>
        _db.Cierres.AnyAsync(c => c.Id == gasto.IdCierre && c.Cerrado == true, ct);

    /// <summary>
    /// Valida y copia los datos: el consultorio tiene que existir (GastosCompartidos no tiene clave foránea a
    /// Consultorios, por eso se verifica a mano), lo mismo el método de pago, y no puede haber dos gastos del mismo
    /// consultorio para el mismo período. Si el gasto no tiene cierre le asigna el activo; al modificar conserva el suyo.
    /// </summary>
    private async Task<Resultado<GastoCompartidoDto>?> CompletarAsync(
        GastoCompartido gasto, GastoCompartidoDatosDto datos, int? idActual, CancellationToken ct)
    {
        var idConsultorio = datos.IdConsultorio!.Value;
        var anio = datos.PeriodoAnio!.Value;
        var mes = datos.PeriodoMes!.Value;

        var consultorio = await _db.Consultorios.AsNoTracking()
            .Where(c => c.Id == idConsultorio)
            .Select(c => new { c.Nombre })
            .FirstOrDefaultAsync(ct);
        if (consultorio is null)
        {
            return new Resultado<GastoCompartidoDto>(ResultadoOperacion.DatosInvalidos, Detalle: "El consultorio elegido no existe.");
        }

        if (await _db.GastosCompartidos.AnyAsync(g =>
                g.IdConsultorio == idConsultorio && g.PeriodoAnio == anio && g.PeriodoMes == mes && g.Id != idActual, ct))
        {
            return new Resultado<GastoCompartidoDto>(
                ResultadoOperacion.YaExiste,
                Detalle: $"El consultorio \"{consultorio.Nombre}\" ya tiene un gasto compartido para {Meses.Nombre(mes)}/{anio}. Modificá ese.");
        }

        if (!await _db.MetodosPago.AnyAsync(m => m.Id == datos.IdMetodoPago, ct))
        {
            return new Resultado<GastoCompartidoDto>(ResultadoOperacion.DatosInvalidos, Detalle: "El método de pago elegido no existe.");
        }

        if (gasto.IdCierre is null)
        {
            var cierre = await _cierres.ObtenerActivoAsync(ct);
            if (cierre.Estado != ResultadoOperacion.Ok)
            {
                return new Resultado<GastoCompartidoDto>(cierre.Estado, Detalle: $"No se puede guardar el gasto compartido. {cierre.Detalle}");
            }

            gasto.IdCierre = cierre.Valor!.IdCierre;
        }

        gasto.FechaCobranza = datos.FechaCobranza;
        gasto.PeriodoMes = mes;
        gasto.PeriodoAnio = anio;
        gasto.IdConsultorio = idConsultorio;
        gasto.Importe = Math.Round(datos.Importe!.Value, 2);
        gasto.IdMetodoPago = datos.IdMetodoPago;
        return null;
    }

    private static IQueryable<GastoCompartidoDto> ADto(IQueryable<GastoCompartido> consulta) =>
        consulta.Select(g => new GastoCompartidoDto(
            g.Id,
            g.FechaCobranza,
            g.PeriodoMes,
            g.PeriodoAnio,
            g.IdConsultorio,
            g.Consultorio != null ? g.Consultorio.Nombre : null,
            g.Consultorio != null ? g.Consultorio.Profesional : null,
            g.Importe,
            g.IdMetodoPago,
            g.MetodoPago != null ? g.MetodoPago.Nombre : null,
            g.IdCierre,
            g.Cierre != null ? g.Cierre.FechaApertura : null,
            g.Cierre != null && g.Cierre.Cerrado == true));
}
