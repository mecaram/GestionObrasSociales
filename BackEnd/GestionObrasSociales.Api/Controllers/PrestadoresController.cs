using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/prestadores")]
public class PrestadoresController : ControllerBase
{
    private readonly PrestadoresService _service;

    public PrestadoresController(PrestadoresService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, con la cantidad de liquidaciones de cada prestador.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<PrestadorResumenDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Todos los prestadores, para listas desplegables.</summary>
    [HttpGet("todos")]
    public async Task<IReadOnlyList<PrestadorDto>> Todos(CancellationToken ct) => await _service.ListarTodosAsync(ct);

    [HttpGet("{idPrestador:int}")]
    public async Task<ActionResult<PrestadorResumenDto>> Obtener(int idPrestador, CancellationToken ct)
    {
        var prestador = await _service.ObtenerAsync(idPrestador, ct);
        return prestador is null ? NoEncontrado() : prestador;
    }

    [HttpPost]
    public async Task<ActionResult<PrestadorResumenDto>> Crear(PrestadorDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idPrestador = resultado.Valor!.IdPrestador }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idPrestador:int}")]
    public async Task<ActionResult<PrestadorResumenDto>> Actualizar(int idPrestador, PrestadorDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idPrestador, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idPrestador:int}")]
    public async Task<IActionResult> Eliminar(int idPrestador, CancellationToken ct)
    {
        return await _service.EliminarAsync(idPrestador, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "El prestador tiene liquidaciones.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<PrestadorResumenDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "CUIT repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Prestador inexistente",
        detail: "No existe un prestador con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
