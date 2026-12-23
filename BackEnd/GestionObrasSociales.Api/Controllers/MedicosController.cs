using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/medicos")]
public class MedicosController : ControllerBase
{
    private readonly MedicosService _service;

    public MedicosController(MedicosService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado. "busqueda" filtra por matrícula (si son dígitos) o por nombre.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<MedicoDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int? idEspecialidad,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, idEspecialidad, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Todos los médicos (código y nombre), para listas desplegables.</summary>
    [HttpGet("todos")]
    public async Task<IReadOnlyList<MedicoResumenDto>> Todos(CancellationToken ct) => await _service.ListarTodosAsync(ct);

    [HttpGet("{idMedico:int}")]
    public async Task<ActionResult<MedicoDto>> Obtener(int idMedico, CancellationToken ct)
    {
        var medico = await _service.ObtenerAsync(idMedico, ct);
        return medico is null ? NoEncontrado() : medico;
    }

    [HttpPost]
    public async Task<ActionResult<MedicoDto>> Crear(MedicoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idMedico = resultado.Valor!.IdMedico }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idMedico:int}")]
    public async Task<ActionResult<MedicoDto>> Actualizar(int idMedico, MedicoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idMedico, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idMedico:int}")]
    public async Task<IActionResult> Eliminar(int idMedico, CancellationToken ct)
    {
        return await _service.EliminarAsync(idMedico, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "El médico tiene liquidaciones registradas.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<MedicoDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Matrícula repetida", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Médico inexistente",
        detail: "No existe un médico con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
