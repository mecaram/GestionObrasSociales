using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/gastos-compartidos")]
public class GastosCompartidosController : ControllerBase
{
    private readonly GastosCompartidosService _service;

    public GastosCompartidosController(GastosCompartidosService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, del período más reciente al más viejo; filtra por consultorio y año.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<GastoCompartidoDto>>> Listar(
        [FromQuery] int? idConsultorio,
        [FromQuery] int? anio,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(idConsultorio, anio, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Años con gastos cargados.</summary>
    [HttpGet("anios")]
    public async Task<IReadOnlyList<int>> Anios(CancellationToken ct) => await _service.ListarAniosAsync(ct);

    [HttpGet("{idGastoCompartido:int}")]
    public async Task<ActionResult<GastoCompartidoDto>> Obtener(int idGastoCompartido, CancellationToken ct)
    {
        var gasto = await _service.ObtenerAsync(idGastoCompartido, ct);
        return gasto is null ? NoEncontrado() : gasto;
    }

    [HttpPost]
    public async Task<ActionResult<GastoCompartidoDto>> Crear(GastoCompartidoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idGastoCompartido = resultado.Valor!.IdGastoCompartido }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idGastoCompartido:int}")]
    public async Task<ActionResult<GastoCompartidoDto>> Actualizar(int idGastoCompartido, GastoCompartidoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idGastoCompartido, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idGastoCompartido:int}")]
    public async Task<IActionResult> Eliminar(int idGastoCompartido, CancellationToken ct)
    {
        return await _service.EliminarAsync(idGastoCompartido, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.CierreCerrado => Problem(
                title: "Cierre cerrado",
                detail: "El cierre del gasto compartido está cerrado. No se puede dar de baja.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<GastoCompartidoDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Gasto compartido repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        ResultadoOperacion.CierreCerrado => Problem(title: "Cierre cerrado", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Gasto compartido inexistente",
        detail: "No existe un gasto compartido con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
