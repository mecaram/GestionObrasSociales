using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/consultorios")]
public class ConsultoriosController : ControllerBase
{
    private readonly ConsultoriosService _service;

    public ConsultoriosController(ConsultoriosService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, ordenado por consultorio y profesional; busca en los dos.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<ConsultorioDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Todos los consultorios, para listas desplegables.</summary>
    [HttpGet("todos")]
    public async Task<IReadOnlyList<ConsultorioDto>> Todos(CancellationToken ct) => await _service.ListarTodosAsync(ct);

    [HttpGet("{idConsultorio:int}")]
    public async Task<ActionResult<ConsultorioDto>> Obtener(int idConsultorio, CancellationToken ct)
    {
        var consultorio = await _service.ObtenerAsync(idConsultorio, ct);
        return consultorio is null ? NoEncontrado() : consultorio;
    }

    [HttpPost]
    public async Task<ActionResult<ConsultorioDto>> Crear(ConsultorioDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idConsultorio = resultado.Valor!.IdConsultorio }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idConsultorio:int}")]
    public async Task<ActionResult<ConsultorioDto>> Actualizar(int idConsultorio, ConsultorioDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idConsultorio, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idConsultorio:int}")]
    public async Task<IActionResult> Eliminar(int idConsultorio, CancellationToken ct)
    {
        return await _service.EliminarAsync(idConsultorio, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "El consultorio tiene servicios o gastos compartidos. Dalos de baja o pasalos a otro consultorio primero.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<ConsultorioDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Consultorio repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Consultorio inexistente",
        detail: "No existe un consultorio con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
