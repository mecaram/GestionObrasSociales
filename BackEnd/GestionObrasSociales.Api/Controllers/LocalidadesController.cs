using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/localidades")]
public class LocalidadesController : ControllerBase
{
    private readonly LocalidadesService _service;

    public LocalidadesController(LocalidadesService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, ordenado por nombre.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<LocalidadDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Todas las localidades, para listas desplegables.</summary>
    [HttpGet("todos")]
    public async Task<IReadOnlyList<LocalidadDto>> Todas(CancellationToken ct) => await _service.ListarTodasAsync(ct);

    [HttpGet("{idLocalidad:int}")]
    public async Task<ActionResult<LocalidadDto>> Obtener(int idLocalidad, CancellationToken ct)
    {
        var localidad = await _service.ObtenerAsync(idLocalidad, ct);
        return localidad is null ? NoEncontrada() : localidad;
    }

    [HttpPost]
    public async Task<ActionResult<LocalidadDto>> Crear(LocalidadDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idLocalidad = resultado.Valor!.IdLocalidad }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idLocalidad:int}")]
    public async Task<ActionResult<LocalidadDto>> Actualizar(int idLocalidad, LocalidadDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idLocalidad, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idLocalidad:int}")]
    public async Task<IActionResult> Eliminar(int idLocalidad, CancellationToken ct)
    {
        return await _service.EliminarAsync(idLocalidad, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrada(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "La localidad está asignada a empresas. Cambiales la localidad primero.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<LocalidadDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrada(),
        ResultadoOperacion.YaExiste => Problem(title: "Localidad repetida", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrada() => Problem(
        title: "Localidad inexistente",
        detail: "No existe una localidad con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
