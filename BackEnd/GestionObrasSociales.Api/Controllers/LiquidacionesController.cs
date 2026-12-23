using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/liquidaciones")]
public class LiquidacionesController : ControllerBase
{
    private readonly LiquidacionesService _service;

    public LiquidacionesController(LiquidacionesService service)
    {
        _service = service;
    }

    // ----------------------------------------------------------------- Cabecera

    /// <summary>Listado paginado, del período más reciente al más viejo. "busqueda" filtra por título.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<LiquidacionDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int? anio,
        [FromQuery] int? idPrestador,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, anio, idPrestador, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Años con liquidaciones, para el filtro del listado.</summary>
    [HttpGet("anios")]
    public async Task<IReadOnlyList<int>> Anios(CancellationToken ct) => await _service.ListarAniosAsync(ct);

    /// <summary>Tipos de prestación y de cálculo admitidos en los renglones.</summary>
    [HttpGet("tipos")]
    public object Tipos() => new
    {
        TiposPrestacion = TiposPrestacion.Todos,
        TiposCalculo = new[] { TiposCalculo.HonorariosYGastos, TiposCalculo.SoloHonorarios, TiposCalculo.SoloGastos }
            .Select(t => new { Valor = t, Descripcion = TiposCalculo.Descripcion(t) }),
    };

    [HttpGet("{idLiquidacion:int}")]
    public async Task<ActionResult<LiquidacionDto>> Obtener(int idLiquidacion, CancellationToken ct)
    {
        var liquidacion = await _service.ObtenerAsync(idLiquidacion, ct);
        return liquidacion is null ? LiquidacionInexistente() : liquidacion;
    }

    /// <summary>Planilla Excel de la liquidación para presentar.</summary>
    [HttpGet("{idLiquidacion:int}/excel")]
    public async Task<IActionResult> Excel(
        int idLiquidacion, [FromServices] LiquidacionExcelService excel, CancellationToken ct)
    {
        var archivo = await excel.GenerarAsync(idLiquidacion, ct);
        return archivo is null ? LiquidacionInexistente() : File(archivo.Contenido, archivo.TipoContenido, archivo.Nombre);
    }

    [HttpPost]
    public async Task<ActionResult<LiquidacionDto>> Crear(LiquidacionDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idLiquidacion = resultado.Valor!.IdLiquidacion }, resultado.Valor)
            : Error(resultado.Estado, resultado.Detalle, LiquidacionInexistente);
    }

    [HttpPut("{idLiquidacion:int}")]
    public async Task<ActionResult<LiquidacionDto>> Actualizar(int idLiquidacion, LiquidacionDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idLiquidacion, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? resultado.Valor!
            : Error(resultado.Estado, resultado.Detalle, LiquidacionInexistente);
    }

    /// <summary>Borra la liquidación con todos sus renglones.</summary>
    [HttpDelete("{idLiquidacion:int}")]
    public async Task<IActionResult> Eliminar(int idLiquidacion, CancellationToken ct)
    {
        return await _service.EliminarAsync(idLiquidacion, ct) switch
        {
            ResultadoOperacion.NoEncontrado => LiquidacionInexistente(),
            ResultadoOperacion.CierreCerrado => CierreCerrado("La liquidación tiene detalles de un cierre cerrado. No se puede dar de baja."),
            _ => NoContent(),
        };
    }

    // ----------------------------------------------------------------- Renglones

    /// <summary>Renglones de la liquidación. "busqueda" filtra por documento o código (dígitos), o por beneficiario o práctica.</summary>
    [HttpGet("{idLiquidacion:int}/renglones")]
    public async Task<ActionResult<IReadOnlyList<RenglonLiquidacionDto>>> ListarRenglones(
        int idLiquidacion, [FromQuery] string? busqueda, CancellationToken ct)
    {
        var renglones = await _service.ListarRenglonesAsync(idLiquidacion, busqueda, ct);
        return renglones is null ? LiquidacionInexistente() : Ok(renglones);
    }

    /// <summary>Beneficiario, práctica y valor sugerido para un renglón, sin guardar nada.</summary>
    [HttpGet("calculo")]
    public async Task<CalculoRenglonDto> Calcular(
        [FromQuery] string? nroDoc, [FromQuery] string? codigo, [FromQuery] int? tipoCalculo, CancellationToken ct)
    {
        return await _service.CalcularAsync(nroDoc, codigo, tipoCalculo, ct);
    }

    [HttpGet("{idLiquidacion:int}/renglones/{idRenglon:int}")]
    public async Task<ActionResult<RenglonLiquidacionDto>> ObtenerRenglon(int idLiquidacion, int idRenglon, CancellationToken ct)
    {
        var renglon = await _service.ObtenerRenglonAsync(idLiquidacion, idRenglon, ct);
        return renglon is null ? RenglonInexistente() : renglon;
    }

    /// <summary>Orden de pago en PDF del reintegro del renglón (409 si no tiene importe reintegrado).</summary>
    [HttpGet("{idLiquidacion:int}/renglones/{idRenglon:int}/orden-pago")]
    public async Task<IActionResult> OrdenPago(
        int idLiquidacion, int idRenglon, [FromServices] OrdenPagoService ordenes, CancellationToken ct)
    {
        var resultado = await ordenes.GenerarAsync(idLiquidacion, idRenglon, ct);
        return resultado.Estado switch
        {
            ResultadoOperacion.Ok => File(resultado.Valor!.Contenido, resultado.Valor.TipoContenido, resultado.Valor.Nombre),
            ResultadoOperacion.NoEncontrado => RenglonInexistente(),
            _ => Problem(title: "No se puede emitir la orden de pago", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        };
    }

    [HttpPost("{idLiquidacion:int}/renglones")]
    public async Task<ActionResult<RenglonLiquidacionDto>> CrearRenglon(
        int idLiquidacion, RenglonLiquidacionDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearRenglonAsync(idLiquidacion, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(ObtenerRenglon), new { idLiquidacion, idRenglon = resultado.Valor!.IdRenglon }, resultado.Valor)
            : Error(resultado.Estado, resultado.Detalle, LiquidacionInexistente);
    }

    [HttpPut("{idLiquidacion:int}/renglones/{idRenglon:int}")]
    public async Task<ActionResult<RenglonLiquidacionDto>> ActualizarRenglon(
        int idLiquidacion, int idRenglon, RenglonLiquidacionDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarRenglonAsync(idLiquidacion, idRenglon, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? resultado.Valor!
            : Error(resultado.Estado, resultado.Detalle, RenglonInexistente);
    }

    [HttpDelete("{idLiquidacion:int}/renglones/{idRenglon:int}")]
    public async Task<IActionResult> EliminarRenglon(int idLiquidacion, int idRenglon, CancellationToken ct)
    {
        return await _service.EliminarRenglonAsync(idLiquidacion, idRenglon, ct) switch
        {
            ResultadoOperacion.NoEncontrado => RenglonInexistente(),
            ResultadoOperacion.CierreCerrado => CierreCerrado("El cierre del detalle está cerrado. No se puede eliminar."),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(ResultadoOperacion estado, string? detalle, Func<ObjectResult> noEncontrado) => estado switch
    {
        ResultadoOperacion.NoEncontrado => noEncontrado(),
        ResultadoOperacion.CierreCerrado => CierreCerrado(detalle),
        _ => Problem(title: "Datos inválidos", detail: detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult CierreCerrado(string? detalle) =>
        Problem(title: "Cierre cerrado", detail: detalle, statusCode: StatusCodes.Status409Conflict);

    private ObjectResult LiquidacionInexistente() => Problem(
        title: "Liquidación inexistente",
        detail: "No existe esa liquidación.",
        statusCode: StatusCodes.Status404NotFound);

    private ObjectResult RenglonInexistente() => Problem(
        title: "Renglón inexistente",
        detail: "No existe ese renglón en la liquidación.",
        statusCode: StatusCodes.Status404NotFound);
}
