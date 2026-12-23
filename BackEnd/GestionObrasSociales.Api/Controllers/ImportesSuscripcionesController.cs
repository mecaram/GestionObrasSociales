using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/importes-suscripciones")]
public class ImportesSuscripcionesController : ControllerBase
{
    private readonly ImportesSuscripcionesService _service;

    public ImportesSuscripcionesController(ImportesSuscripcionesService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, del período más reciente al más viejo; filtra por suscripción y año.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<ImporteSuscripcionDto>>> Listar(
        [FromQuery] string? suscripcion,
        [FromQuery] int? anio,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(suscripcion, anio, pagina, tamanioPagina, ct);
    }

    /// <summary>Años con importes cargados.</summary>
    [HttpGet("anios")]
    public async Task<IReadOnlyList<int>> Anios(CancellationToken ct) => await _service.ListarAniosAsync(ct);

    /// <summary>Todos los importes, para listas desplegables.</summary>
    [HttpGet("todos")]
    public async Task<IReadOnlyList<ImporteSuscripcionDto>> Todos(CancellationToken ct) => await _service.ListarTodosAsync(ct);

    [HttpGet("{idImporteSuscripcion:int}")]
    public async Task<ActionResult<ImporteSuscripcionDto>> Obtener(int idImporteSuscripcion, CancellationToken ct)
    {
        var importe = await _service.ObtenerAsync(idImporteSuscripcion, ct);
        return importe is null ? NoEncontrado() : importe;
    }

    [HttpPost]
    public async Task<ActionResult<ImporteSuscripcionDto>> Crear(ImporteSuscripcionDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idImporteSuscripcion = resultado.Valor!.IdImporteSuscripcion }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idImporteSuscripcion:int}")]
    public async Task<ActionResult<ImporteSuscripcionDto>> Actualizar(int idImporteSuscripcion, ImporteSuscripcionDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idImporteSuscripcion, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idImporteSuscripcion:int}")]
    public async Task<IActionResult> Eliminar(int idImporteSuscripcion, CancellationToken ct)
    {
        return await _service.EliminarAsync(idImporteSuscripcion, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.TieneCobranzas => Problem(
                title: "No se puede dar de baja",
                detail: "Hay cobranzas registradas de esa suscripción y período.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<ImporteSuscripcionDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Importe repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Importe de suscripción inexistente",
        detail: "No existe un importe de suscripción con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
