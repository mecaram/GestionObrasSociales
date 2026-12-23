using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/servicios")]
public class ServiciosController : ControllerBase
{
    private readonly ServiciosService _service;

    public ServiciosController(ServiciosService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, ordenado por servicio y consultorio; filtra por texto y por consultorio.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<ServicioDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int? idConsultorio,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, idConsultorio, orden, descendente, pagina, tamanioPagina, ct);
    }

    [HttpGet("{idServicio:int}")]
    public async Task<ActionResult<ServicioDto>> Obtener(int idServicio, CancellationToken ct)
    {
        var servicio = await _service.ObtenerAsync(idServicio, ct);
        return servicio is null ? NoEncontrado() : servicio;
    }

    [HttpPost]
    public async Task<ActionResult<ServicioDto>> Crear(ServicioDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idServicio = resultado.Valor!.IdServicio }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idServicio:int}")]
    public async Task<ActionResult<ServicioDto>> Actualizar(int idServicio, ServicioDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idServicio, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idServicio:int}")]
    public async Task<IActionResult> Eliminar(int idServicio, CancellationToken ct)
    {
        return await _service.EliminarAsync(idServicio, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<ServicioDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Servicio repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Servicio inexistente",
        detail: "No existe un servicio con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
