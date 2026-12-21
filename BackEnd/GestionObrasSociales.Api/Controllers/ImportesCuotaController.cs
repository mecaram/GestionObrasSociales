using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/importes-cuota")]
public class ImportesCuotaController : ControllerBase
{
    private readonly ImportesCuotaService _service;

    public ImportesCuotaController(ImportesCuotaService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, del período más reciente al más viejo; filtra por suscripción y año.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<ImporteCuotaDto>>> Listar(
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

    [HttpGet("{idImporteCuota:int}")]
    public async Task<ActionResult<ImporteCuotaDto>> Obtener(int idImporteCuota, CancellationToken ct)
    {
        var importe = await _service.ObtenerAsync(idImporteCuota, ct);
        return importe is null ? NoEncontrado() : importe;
    }

    [HttpPost]
    public async Task<ActionResult<ImporteCuotaDto>> Crear(ImporteCuotaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idImporteCuota = resultado.Valor!.IdImporteCuota }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idImporteCuota:int}")]
    public async Task<ActionResult<ImporteCuotaDto>> Actualizar(int idImporteCuota, ImporteCuotaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idImporteCuota, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idImporteCuota:int}")]
    public async Task<IActionResult> Eliminar(int idImporteCuota, CancellationToken ct)
    {
        return await _service.EliminarAsync(idImporteCuota, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<ImporteCuotaDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Importe repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Importe de cuota inexistente",
        detail: "No existe un importe de cuota con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
