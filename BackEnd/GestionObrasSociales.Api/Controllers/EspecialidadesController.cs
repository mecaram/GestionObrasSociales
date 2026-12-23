using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/especialidades")]
public class EspecialidadesController : ControllerBase
{
    private readonly EspecialidadesService _service;

    public EspecialidadesController(EspecialidadesService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, con la cantidad de médicos de cada especialidad.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<EspecialidadResumenDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Todas las especialidades, para listas desplegables.</summary>
    [HttpGet("todas")]
    public async Task<IReadOnlyList<EspecialidadDto>> Todas(CancellationToken ct) =>
        await _service.ListarTodasAsync(ct);

    [HttpGet("{idEspecialidad:int}")]
    public async Task<ActionResult<EspecialidadResumenDto>> Obtener(int idEspecialidad, CancellationToken ct)
    {
        var especialidad = await _service.ObtenerAsync(idEspecialidad, ct);
        return especialidad is null ? NoEncontrada() : especialidad;
    }

    [HttpPost]
    public async Task<ActionResult<EspecialidadResumenDto>> Crear(EspecialidadDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idEspecialidad = resultado.Valor!.IdEspecialidad }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idEspecialidad:int}")]
    public async Task<ActionResult<EspecialidadResumenDto>> Actualizar(
        int idEspecialidad, EspecialidadDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idEspecialidad, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idEspecialidad:int}")]
    public async Task<IActionResult> Eliminar(int idEspecialidad, CancellationToken ct)
    {
        return await _service.EliminarAsync(idEspecialidad, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrada(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "La especialidad tiene médicos asignados.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<EspecialidadResumenDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrada(),
        ResultadoOperacion.YaExiste => Problem(title: "Especialidad repetida", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrada() => Problem(
        title: "Especialidad inexistente",
        detail: "No existe una especialidad con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
