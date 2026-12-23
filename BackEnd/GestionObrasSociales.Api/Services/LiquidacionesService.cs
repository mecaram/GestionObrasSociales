using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

/// <summary>
/// Liquidaciones (cabecera) y sus renglones (detalle).
/// Valor sugerido de un renglón: honorarios y/o gastos según el tipo de cálculo, donde cada uno es
/// el valor por unidad del grupo de la práctica (columna D si el beneficiario es Directo, M si no)
/// por las unidades de la práctica en el nomenclador. El usuario puede cambiarlo.
/// </summary>
public class LiquidacionesService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;
    private readonly CierresService _cierres;

    public LiquidacionesService(AppDbContext db, CierresService cierres)
    {
        _db = db;
        _cierres = cierres;
    }

    // ----------------------------------------------------------------- Cabecera

    public async Task<PaginaDto<LiquidacionDto>> ListarAsync(
        string? busqueda, int? anio, int? idPrestador, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Liquidaciones.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = consulta.Where(l => l.Titulo != null && l.Titulo.Contains(busqueda));
        }

        if (anio is not null)
        {
            consulta = consulta.Where(l => l.PeriodoAnio == anio);
        }

        if (idPrestador is not null)
        {
            consulta = consulta.Where(l => l.IdPrestador == idPrestador);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<LiquidacionDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "periodo" descendente.
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Liquidacion> Ordenar(IQueryable<Liquidacion> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "periodo" => consulta.Por(l => l.PeriodoAnio * 12 + l.PeriodoMes, descendente),
            "titulo" => consulta.Por(l => l.Titulo, descendente),
            "prestador" => consulta.Por(l => l.Prestador!.Nombre, descendente),
            "fecha" => consulta.Por(l => l.FechaLiquidacion, descendente),
            "renglones" => consulta.Por(l => l.Detalle.Count, descendente),
            "total" => consulta.Por(l => l.Detalle.Sum(d => (d.Cantidad ?? 0) * (d.ValorUnitario ?? 0)), descendente),
            _ => consulta.OrderByDescending(l => l.PeriodoAnio * 12 + l.PeriodoMes),
        })
        .ThenByDescending(l => l.PeriodoAnio).ThenByDescending(l => l.PeriodoMes).ThenByDescending(l => l.Id);

    /// <summary>Años con liquidaciones, del más reciente al más viejo (para el filtro del listado).</summary>
    public async Task<IReadOnlyList<int>> ListarAniosAsync(CancellationToken ct) =>
        await _db.Liquidaciones.AsNoTracking()
            .Where(l => l.PeriodoAnio != null)
            .Select(l => l.PeriodoAnio!.Value)
            .Distinct()
            .OrderByDescending(a => a)
            .ToListAsync(ct);

    public async Task<LiquidacionDto?> ObtenerAsync(int idLiquidacion, CancellationToken ct) =>
        await ADto(_db.Liquidaciones.AsNoTracking().Where(l => l.Id == idLiquidacion)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<LiquidacionDto>> CrearAsync(LiquidacionDatosDto datos, CancellationToken ct)
    {
        var error = await ValidarCabeceraAsync(datos, ct);
        if (error is not null)
        {
            return error;
        }

        var liquidacion = new Liquidacion();
        Copiar(datos, liquidacion);
        _db.Liquidaciones.Add(liquidacion);
        await _db.SaveChangesAsync(ct);

        return new Resultado<LiquidacionDto>(ResultadoOperacion.Ok, await ObtenerAsync(liquidacion.Id, ct));
    }

    public async Task<Resultado<LiquidacionDto>> ActualizarAsync(int idLiquidacion, LiquidacionDatosDto datos, CancellationToken ct)
    {
        var liquidacion = await _db.Liquidaciones.FirstOrDefaultAsync(l => l.Id == idLiquidacion, ct);
        if (liquidacion is null)
        {
            return new Resultado<LiquidacionDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await ValidarCabeceraAsync(datos, ct);
        if (error is not null)
        {
            return error;
        }

        Copiar(datos, liquidacion);
        await _db.SaveChangesAsync(ct);

        return new Resultado<LiquidacionDto>(ResultadoOperacion.Ok, await ObtenerAsync(idLiquidacion, ct));
    }

    /// <summary>Borra la liquidación con todos sus renglones, en una sola transacción.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idLiquidacion, CancellationToken ct)
    {
        var liquidacion = await _db.Liquidaciones.FirstOrDefaultAsync(l => l.Id == idLiquidacion, ct);
        if (liquidacion is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        // La baja borra todos los renglones: no se permite si alguno es de un cierre cerrado.
        if (await _db.LiquidacionesDetalle.AnyAsync(d =>
                d.IdLiquidacion == idLiquidacion && _db.Cierres.Any(c => c.Id == d.IdCierre && c.Cerrado == true), ct))
        {
            return ResultadoOperacion.CierreCerrado;
        }

        await using var transaccion = await _db.Database.BeginTransactionAsync(ct);
        await _db.LiquidacionesDetalle.Where(d => d.IdLiquidacion == idLiquidacion).ExecuteDeleteAsync(ct);
        _db.Liquidaciones.Remove(liquidacion);
        await _db.SaveChangesAsync(ct);
        await transaccion.CommitAsync(ct);

        return ResultadoOperacion.Ok;
    }

    private async Task<Resultado<LiquidacionDto>?> ValidarCabeceraAsync(LiquidacionDatosDto datos, CancellationToken ct)
    {
        if (!await _db.Prestadores.AnyAsync(p => p.Id == datos.IdPrestador, ct))
        {
            return new Resultado<LiquidacionDto>(ResultadoOperacion.DatosInvalidos, Detalle: "El prestador elegido no existe.");
        }

        return null;
    }

    private static void Copiar(LiquidacionDatosDto origen, Liquidacion destino)
    {
        destino.PeriodoMes = origen.PeriodoMes;
        destino.PeriodoAnio = origen.PeriodoAnio;
        destino.Titulo = string.IsNullOrWhiteSpace(origen.Titulo)
            ? $"{Meses.Nombre(origen.PeriodoMes!.Value)}/{origen.PeriodoAnio}"
            : origen.Titulo.Trim();
        destino.IdPrestador = origen.IdPrestador;
        destino.FechaLiquidacion = origen.FechaLiquidacion;
    }

    private static IQueryable<LiquidacionDto> ADto(IQueryable<Liquidacion> consulta) =>
        consulta.Select(l => new LiquidacionDto(
            l.Id,
            l.PeriodoMes,
            l.PeriodoAnio,
            l.Titulo,
            l.IdPrestador,
            l.Prestador != null ? l.Prestador.Nombre : null,
            l.FechaLiquidacion,
            l.Detalle.Count,
            l.Detalle.Sum(d => (d.Cantidad ?? 0) * (d.ValorUnitario ?? 0))));

    // ----------------------------------------------------------------- Renglones

    /// <summary>Renglones de una liquidación (null si la liquidación no existe). "busqueda" filtra por documento, beneficiario, código o práctica.</summary>
    public async Task<IReadOnlyList<RenglonLiquidacionDto>?> ListarRenglonesAsync(
        int idLiquidacion, string? busqueda, CancellationToken ct)
    {
        if (!await _db.Liquidaciones.AnyAsync(l => l.Id == idLiquidacion, ct))
        {
            return null;
        }

        var consulta = _db.LiquidacionesDetalle.AsNoTracking().Where(d => d.IdLiquidacion == idLiquidacion);

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            consulta = busqueda.All(char.IsDigit)
                ? consulta.Where(d => (d.NroDoc != null && d.NroDoc.StartsWith(busqueda)) ||
                                      (d.IdCodigo != null && d.IdCodigo.StartsWith(busqueda)))
                : consulta.Where(d => (d.Beneficiario != null && d.Beneficiario.Contains(busqueda)) ||
                                      (d.Nombre != null && d.Nombre.Contains(busqueda)));
        }

        return await ARenglonDto(consulta.OrderBy(d => d.Fecha).ThenBy(d => d.Beneficiario).ThenBy(d => d.Id))
            .ToListAsync(ct);
    }

    public async Task<RenglonLiquidacionDto?> ObtenerRenglonAsync(int idLiquidacion, int idRenglon, CancellationToken ct) =>
        await ARenglonDto(_db.LiquidacionesDetalle.AsNoTracking()
                .Where(d => d.Id == idRenglon && d.IdLiquidacion == idLiquidacion))
            .FirstOrDefaultAsync(ct);

    /// <summary>Lo que la API completaría para un renglón con estos datos, y el valor unitario sugerido.</summary>
    public async Task<CalculoRenglonDto> CalcularAsync(string? nroDoc, string? codigo, int? tipoCalculo, CancellationToken ct)
    {
        var beneficiario = string.IsNullOrWhiteSpace(nroDoc)
            ? null
            : await _db.Beneficiarios.AsNoTracking().FirstOrDefaultAsync(b => b.NroDoc == nroDoc.Trim(), ct);

        var practica = string.IsNullOrWhiteSpace(codigo)
            ? null
            : await _db.Nomenclador.AsNoTracking().Include(p => p.Grupo)
                .OrderBy(p => p.Id)
                .FirstOrDefaultAsync(p => p.Codigo == codigo.Trim(), ct);

        var valores = Valorizar(practica, beneficiario?.TipoBeneficiario, tipoCalculo ?? TiposCalculo.HonorariosYGastos);

        return new CalculoRenglonDto(
            beneficiario?.Nombre,
            beneficiario?.TipoBeneficiario,
            TiposBeneficiario.Descripcion(beneficiario?.TipoBeneficiario),
            practica?.Nombre,
            practica?.IdGrupo,
            practica?.Grupo?.Nombre,
            valores.Honorarios,
            valores.CantHonorarios,
            valores.SubTotalHonorarios,
            valores.Gastos,
            valores.CantGastos,
            valores.SubTotalGastos,
            valores.SubTotalHonorarios + valores.SubTotalGastos);
    }

    public async Task<Resultado<RenglonLiquidacionDto>> CrearRenglonAsync(
        int idLiquidacion, RenglonLiquidacionDatosDto datos, CancellationToken ct)
    {
        if (!await _db.Liquidaciones.AnyAsync(l => l.Id == idLiquidacion, ct))
        {
            return new Resultado<RenglonLiquidacionDto>(ResultadoOperacion.NoEncontrado);
        }

        var renglon = new LiquidacionDetalle { IdLiquidacion = idLiquidacion };
        var error = await CopiarRenglonAsync(datos, renglon, esNuevo: true, ct);
        if (error is not null)
        {
            return error;
        }

        // Solo en el alta: los renglones viejos sin cierre no pasan al activo cuando se modifican.
        var cierre = await _cierres.ObtenerActivoAsync(ct);
        if (cierre.Estado != ResultadoOperacion.Ok)
        {
            return Invalido($"No se puede agregar el detalle. {cierre.Detalle}");
        }

        renglon.IdCierre = cierre.Valor!.IdCierre;
        _db.LiquidacionesDetalle.Add(renglon);
        await _db.SaveChangesAsync(ct);

        return new Resultado<RenglonLiquidacionDto>(ResultadoOperacion.Ok, await ObtenerRenglonAsync(idLiquidacion, renglon.Id, ct));
    }

    public async Task<Resultado<RenglonLiquidacionDto>> ActualizarRenglonAsync(
        int idLiquidacion, int idRenglon, RenglonLiquidacionDatosDto datos, CancellationToken ct)
    {
        var renglon = await _db.LiquidacionesDetalle
            .FirstOrDefaultAsync(d => d.Id == idRenglon && d.IdLiquidacion == idLiquidacion, ct);
        if (renglon is null)
        {
            return new Resultado<RenglonLiquidacionDto>(ResultadoOperacion.NoEncontrado);
        }

        if (await CierreCerradoAsync(renglon, ct))
        {
            return new Resultado<RenglonLiquidacionDto>(
                ResultadoOperacion.CierreCerrado,
                Detalle: $"El detalle pertenece al cierre N.º {renglon.IdCierre}, que está cerrado. No se puede modificar.");
        }

        var error = await CopiarRenglonAsync(datos, renglon, esNuevo: false, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<RenglonLiquidacionDto>(ResultadoOperacion.Ok, await ObtenerRenglonAsync(idLiquidacion, idRenglon, ct));
    }

    public async Task<ResultadoOperacion> EliminarRenglonAsync(int idLiquidacion, int idRenglon, CancellationToken ct)
    {
        var renglon = await _db.LiquidacionesDetalle
            .FirstOrDefaultAsync(d => d.Id == idRenglon && d.IdLiquidacion == idLiquidacion, ct);
        if (renglon is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await CierreCerradoAsync(renglon, ct))
        {
            return ResultadoOperacion.CierreCerrado;
        }

        _db.LiquidacionesDetalle.Remove(renglon);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>Los renglones sin cierre (anteriores a los cierres) no se bloquean.</summary>
    private Task<bool> CierreCerradoAsync(LiquidacionDetalle renglon, CancellationToken ct) =>
        _db.Cierres.AnyAsync(c => c.Id == renglon.IdCierre && c.Cerrado == true, ct);

    /// <summary>
    /// Valida y copia los datos al renglón. Beneficiario, práctica y valores por unidad se toman de sus
    /// tablas al dar de alta, o al modificar si cambia el documento, el código o el tipo de cálculo.
    /// Si no cambian, se conservan los valores guardados (los del momento en que se cargó el renglón).
    /// </summary>
    private async Task<Resultado<RenglonLiquidacionDto>?> CopiarRenglonAsync(
        RenglonLiquidacionDatosDto datos, LiquidacionDetalle renglon, bool esNuevo, CancellationToken ct)
    {
        var tipoPrestacion = TiposPrestacion.Normalizar(datos.TipoPrestacion);
        if (tipoPrestacion is null)
        {
            return Invalido("El tipo de prestación debe ser Ambulatorio o Internación.");
        }


        if (datos.IdMetodoPago is not null && !await _db.MetodosPago.AnyAsync(m => m.Id == datos.IdMetodoPago, ct))
        {
            return Invalido("El método de pago elegido no existe.");
        }
        if (!await _db.Medicos.AnyAsync(m => m.Id == datos.IdMedico, ct))
        {
            return Invalido("El médico elegido no existe.");
        }

        var nroDoc = datos.NroDoc.Trim();
        var codigo = datos.IdCodigo.Trim();
        var tipoCalculo = datos.TipoCalculo!.Value;
        var recalcular = esNuevo || nroDoc != renglon.NroDoc || codigo != renglon.IdCodigo || tipoCalculo != renglon.TipoCalculo;

        if (recalcular)
        {
            var beneficiario = await _db.Beneficiarios.AsNoTracking().FirstOrDefaultAsync(b => b.NroDoc == nroDoc, ct);
            if (beneficiario is null)
            {
                return Invalido($"No existe un beneficiario con el documento {nroDoc}.");
            }

            var practica = await _db.Nomenclador.AsNoTracking().Include(p => p.Grupo)
                .OrderBy(p => p.Id)
                .FirstOrDefaultAsync(p => p.Codigo == codigo, ct);
            if (practica is null)
            {
                return Invalido($"No existe una práctica con el código {codigo} en el nomenclador.");
            }

            var valores = Valorizar(practica, beneficiario.TipoBeneficiario, tipoCalculo);

            renglon.TipoDoc = beneficiario.TipoDoc ?? "DNI";
            renglon.NroDoc = nroDoc;
            renglon.Beneficiario = Recortar(beneficiario.Nombre, 80);
            renglon.TipoBeneficiario = beneficiario.TipoBeneficiario;
            renglon.IdCodigo = codigo;
            renglon.Nombre = Recortar(practica.Nombre, 80);
            renglon.IdGrupo = practica.IdGrupo;
            renglon.TipoCalculo = tipoCalculo;
            renglon.Honorarios = valores.Honorarios;
            renglon.CantHonorarios = valores.CantHonorarios;
            renglon.SubTotalPrecioHonorarios = valores.SubTotalHonorarios;
            renglon.Gastos = valores.Gastos;
            renglon.CantGastos = valores.CantGastos;
            renglon.SubTotalPrecioGastos = valores.SubTotalGastos;
        }

        // Valor unitario: el ingresado o, si quedó vacío, el sugerido. Tiene que ser mayor que cero.
        var valorUnitario = datos.ValorUnitario
            ?? (renglon.SubTotalPrecioHonorarios ?? 0) + (renglon.SubTotalPrecioGastos ?? 0);
        if (valorUnitario <= 0)
        {
            return Invalido("El valor unitario debe ser mayor que cero. La práctica no tiene valor sugerido: ingresalo.");
        }

        renglon.Fecha = datos.Fecha;
        renglon.IdMedico = datos.IdMedico;
        renglon.TipoPrestacion = tipoPrestacion;
        renglon.NroComprobante = datos.NroComprobante;
        renglon.ComprobanteParcial = datos.ComprobanteParcial;
        renglon.IdMetodoPago = datos.IdMetodoPago;
        renglon.Reintegrado = datos.Reintegrado is null ? null : Math.Round(datos.Reintegrado.Value, 2);
        renglon.Cantidad = datos.Cantidad;
        renglon.ValorUnitario = valorUnitario;

        return null;
    }

    private readonly record struct Valores(
        decimal Honorarios, int CantHonorarios, decimal SubTotalHonorarios,
        decimal Gastos, int CantGastos, decimal SubTotalGastos);

    /// <summary>Valores por unidad del grupo (D o M según el tipo de beneficiario) por las unidades del nomenclador.</summary>
    private static Valores Valorizar(PracticaNomenclador? practica, int? tipoBeneficiario, int tipoCalculo)
    {
        var grupo = practica?.Grupo;
        if (grupo is null)
        {
            return default;
        }

        var directo = tipoBeneficiario != TiposBeneficiario.NoDirecto;
        var honorarios = (directo ? grupo.HonorariosDirecto : grupo.HonorariosNoDirecto) ?? 0;
        var gastos = (directo ? grupo.GastosDirecto : grupo.GastosNoDirecto) ?? 0;
        var unidadesHonorarios = (decimal)(practica!.Honorarios ?? 0);
        var unidadesGastos = (decimal)(practica.Gastos ?? 0);

        var conHonorarios = TiposCalculo.IncluyeHonorarios(tipoCalculo);
        var conGastos = TiposCalculo.IncluyeGastos(tipoCalculo);

        return new Valores(
            conHonorarios ? honorarios : 0,
            conHonorarios ? (int)Math.Round(unidadesHonorarios, MidpointRounding.AwayFromZero) : 0,
            conHonorarios ? Math.Round(honorarios * unidadesHonorarios, 2) : 0,
            conGastos ? gastos : 0,
            conGastos ? (int)Math.Round(unidadesGastos, MidpointRounding.AwayFromZero) : 0,
            conGastos ? Math.Round(gastos * unidadesGastos, 2) : 0);
    }

    private static Resultado<RenglonLiquidacionDto> Invalido(string detalle) =>
        new(ResultadoOperacion.DatosInvalidos, Detalle: detalle);

    private static string? Recortar(string? texto, int largo) =>
        texto is null || texto.Length <= largo ? texto : texto[..largo];

    private IQueryable<RenglonLiquidacionDto> ARenglonDto(IQueryable<LiquidacionDetalle> consulta) =>
        consulta.Select(d => new RenglonLiquidacionDto(
            d.Id,
            d.IdLiquidacion,
            d.Fecha,
            d.TipoDoc,
            d.NroDoc,
            d.Beneficiario,
            d.TipoBeneficiario,
            d.IdCodigo,
            d.Nombre,
            d.IdGrupo,
            d.TipoPrestacion,
            d.TipoCalculo,
            d.TipoCalculo == TiposCalculo.HonorariosYGastos ? "Honorarios y gastos"
                : d.TipoCalculo == TiposCalculo.SoloHonorarios ? "Solo honorarios"
                : d.TipoCalculo == TiposCalculo.SoloGastos ? "Solo gastos"
                : null,
            d.Honorarios,
            d.CantHonorarios,
            d.SubTotalPrecioHonorarios,
            d.Gastos,
            d.CantGastos,
            d.SubTotalPrecioGastos,
            d.Cantidad,
            d.ValorUnitario,
            (d.Cantidad ?? 0) * (d.ValorUnitario ?? 0),
            d.IdMedico,
            d.Medico != null ? d.Medico.Nombre : null,
            d.NroComprobante,
            d.ComprobanteParcial == true,
            d.Reintegrado,
            d.IdMetodoPago,
            d.MetodoPago != null ? d.MetodoPago.Nombre : null,
            d.IdCierre,
            _db.Cierres.Any(c => c.Id == d.IdCierre && c.Cerrado == true),
            _db.LiquidacionesDetalle.Count(o => o.IdLiquidacion == d.IdLiquidacion && o.Id <= d.Id)));
}
