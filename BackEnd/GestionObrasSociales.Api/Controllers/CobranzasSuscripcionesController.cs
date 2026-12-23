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

    /// <summary>Listado paginado, de la más reciente a la más vieja; filtra por beneficiario, suscripción y año del período.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<CobranzaSuscripcionDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? suscripcion,
        [FromQuery] int? anio,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, suscripcion, anio, pagina, tamanioPagina, ct);
    }

    [HttpGet("{idCobranzaSuscripcion:int}")]
    public async Task<ActionResult<CobranzaSuscripcionDto>> Obtener(int idCobranzaSuscripcion, CancellationToken ct)
    {
        var cobranza = await _service.ObtenerAsync(idCobranzaSuscripcion, ct);
        return cobranza is null ? NoEncontrado() : cobranza;
    }

    [HttpPost]
    public async Task<ActionResult<CobranzaSuscripcionDto>> Crear(CobranzaSuscripcionDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(
                nameof(Obtener), new { idCobranzaSuscripcion = resultado.Valor!.IdCobranzaSuscripcion }, resultado.Valor)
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

    private ObjectResult Error(Resultado<CobranzaSuscripcionDto> resultado) => resultado.Estado switch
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
