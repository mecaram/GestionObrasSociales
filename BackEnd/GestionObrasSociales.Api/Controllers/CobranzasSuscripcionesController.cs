using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/cobranzas-suscripciones")]
public class CobranzasSuscripcionesController : ControllerBase
{
    private readonly CobranzasSuscripcionesService _service;

    public CobranzasSuscripcionesController(CobranzasSuscripcionesService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado; filtra por beneficiario, suscripción, año del período y recibo, y ordena por la columna indicada (por defecto, de la más reciente a la más vieja).</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<CobranzaSuscripcionDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? suscripcion,
        [FromQuery] int? anio,
        [FromQuery] int? recibo,
        [FromQuery] string? orden,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, suscripcion, anio, recibo, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Suscripciones y períodos que el beneficiario todavía no pagó.</summary>
    [HttpGet("pendientes")]
    public async Task<IReadOnlyList<ImporteSuscripcionDto>> Pendientes([FromQuery] int idBeneficiario, CancellationToken ct) =>
        await _service.ListarPendientesAsync(idBeneficiario, ct);

    [HttpGet("{idCobranzaSuscripcion:int}")]
    public async Task<ActionResult<CobranzaSuscripcionDto>> Obtener(int idCobranzaSuscripcion, CancellationToken ct)
    {
        var cobranza = await _service.ObtenerAsync(idCobranzaSuscripcion, ct);
        return cobranza is null ? NoEncontrado() : cobranza;
    }

    /// <summary>Registra los períodos que se pagan juntos, con un mismo número de recibo; devuelve una cobranza por período.</summary>
    [HttpPost]
    public async Task<ActionResult<IReadOnlyList<CobranzaSuscripcionDto>>> Crear(ReciboDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? StatusCode(StatusCodes.Status201Created, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idCobranzaSuscripcion:int}")]
    public async Task<ActionResult<CobranzaSuscripcionDto>> Actualizar(
        int idCobranzaSuscripcion, CobranzaSuscripcionDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idCobranzaSuscripcion, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idCobranzaSuscripcion:int}")]
    public async Task<IActionResult> Eliminar(int idCobranzaSuscripcion, CancellationToken ct)
    {
        return await _service.EliminarAsync(idCobranzaSuscripcion, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.CierreCerrado => Problem(
                title: "Cierre cerrado",
                detail: "El cierre de la cobranza está cerrado. No se puede dar de baja.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error<T>(Resultado<T> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Cobranza repetida", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        ResultadoOperacion.CierreCerrado => Problem(title: "Cierre cerrado", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Cobranza inexistente",
        detail: "No existe una cobranza con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
