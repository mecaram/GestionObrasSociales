using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/nomenclador-odontologico")]
public class NomencladorOdontologicoController : ControllerBase
{
    private readonly NomencladorOdontologicoService _service;

    public NomencladorOdontologicoController(NomencladorOdontologicoService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado. "busqueda" filtra por código (si son dígitos) o por nombre.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<PracticaOdontologicaDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, pagina, tamanioPagina, ct);
    }

    [HttpGet("{idPractica:int}")]
    public async Task<ActionResult<PracticaOdontologicaDto>> Obtener(int idPractica, CancellationToken ct)
    {
        var practica = await _service.ObtenerAsync(idPractica, ct);
        return practica is null ? NoEncontrada() : practica;
    }

    [HttpPost]
    public async Task<ActionResult<PracticaOdontologicaDto>> Crear(PracticaOdontologicaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idPractica = resultado.Valor!.IdPractica }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idPractica:int}")]
    public async Task<ActionResult<PracticaOdontologicaDto>> Actualizar(
        int idPractica, PracticaOdontologicaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idPractica, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idPractica:int}")]
    public async Task<IActionResult> Eliminar(int idPractica, CancellationToken ct)
    {
        return await _service.EliminarAsync(idPractica, ct) == ResultadoOperacion.NoEncontrado
            ? NoEncontrada()
            : NoContent();
    }

    private ObjectResult Error(Resultado<PracticaOdontologicaDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrada(),
        ResultadoOperacion.YaExiste => Problem(title: "Código repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrada() => Problem(
        title: "Práctica inexistente",
        detail: "No existe esa práctica en el nomenclador odontológico.",
        statusCode: StatusCodes.Status404NotFound);
}
