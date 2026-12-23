using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/metodos-de-pago")]
public class MetodosPagoController : ControllerBase
{
    private readonly MetodosPagoService _service;

    public MetodosPagoController(MetodosPagoService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, ordenado por nombre.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<MetodoPagoDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Todos los métodos de pago, para listas desplegables.</summary>
    [HttpGet("todos")]
    public async Task<IReadOnlyList<MetodoPagoDto>> Todos(CancellationToken ct) => await _service.ListarTodosAsync(ct);

    [HttpGet("{idMetodoPago:int}")]
    public async Task<ActionResult<MetodoPagoDto>> Obtener(int idMetodoPago, CancellationToken ct)
    {
        var metodo = await _service.ObtenerAsync(idMetodoPago, ct);
        return metodo is null ? NoEncontrado() : metodo;
    }

    [HttpPost]
    public async Task<ActionResult<MetodoPagoDto>> Crear(MetodoPagoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idMetodoPago = resultado.Valor!.IdMetodoPago }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idMetodoPago:int}")]
    public async Task<ActionResult<MetodoPagoDto>> Actualizar(int idMetodoPago, MetodoPagoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idMetodoPago, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idMetodoPago:int}")]
    public async Task<IActionResult> Eliminar(int idMetodoPago, CancellationToken ct)
    {
        return await _service.EliminarAsync(idMetodoPago, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "El método de pago se usa en detalles de liquidaciones o en gastos compartidos.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<MetodoPagoDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Método de pago repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Método de pago inexistente",
        detail: "No existe un método de pago con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
