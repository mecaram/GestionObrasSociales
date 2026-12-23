using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/grupos")]
public class GruposController : ControllerBase
{
    private readonly GruposService _service;

    public GruposController(GruposService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado. "busqueda" filtra por código (si son dígitos) o por nombre.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<GrupoDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? tipo,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, tipo, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Tipos de grupo admitidos, para listas desplegables.</summary>
    [HttpGet("tipos")]
    public IReadOnlyList<string> Tipos() => TiposGrupo.Todos;

    /// <summary>Todos los grupos (código y nombre), para listas desplegables.</summary>
    [HttpGet("todos")]
    public async Task<IReadOnlyList<GrupoResumenDto>> Todos(CancellationToken ct) => await _service.ListarTodosAsync(ct);

    [HttpGet("{idGrupo:int}")]
    public async Task<ActionResult<GrupoDto>> Obtener(int idGrupo, CancellationToken ct)
    {
        var grupo = await _service.ObtenerAsync(idGrupo, ct);
        return grupo is null ? NoEncontrado() : grupo;
    }

    [HttpPost]
    public async Task<ActionResult<GrupoDto>> Crear(GrupoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idGrupo = resultado.Valor!.IdGrupo }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idGrupo:int}")]
    public async Task<ActionResult<GrupoDto>> Actualizar(int idGrupo, GrupoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idGrupo, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idGrupo:int}")]
    public async Task<IActionResult> Eliminar(int idGrupo, CancellationToken ct)
    {
        return await _service.EliminarAsync(idGrupo, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "El grupo se usa en el nomenclador o en liquidaciones.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<GrupoDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Grupo repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Grupo inexistente",
        detail: "No existe un grupo con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
