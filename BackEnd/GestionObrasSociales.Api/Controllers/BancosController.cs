using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/bancos")]
public class BancosController : ControllerBase
{
    private readonly BancosService _service;

    public BancosController(BancosService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, ordenado por banco y sucursal.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<BancoDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, orden, descendente, pagina, tamanioPagina, ct);
    }

    [HttpGet("{idBanco:int}")]
    public async Task<ActionResult<BancoDto>> Obtener(int idBanco, CancellationToken ct)
    {
        var banco = await _service.ObtenerAsync(idBanco, ct);
        return banco is null ? NoEncontrado() : banco;
    }

    [HttpPost]
    public async Task<ActionResult<BancoDto>> Crear(BancoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idBanco = resultado.Valor!.IdBanco }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idBanco:int}")]
    public async Task<ActionResult<BancoDto>> Actualizar(int idBanco, BancoDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idBanco, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idBanco:int}")]
    public async Task<IActionResult> Eliminar(int idBanco, CancellationToken ct)
    {
        return await _service.EliminarAsync(idBanco, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<BancoDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Banco repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Banco inexistente",
        detail: "No existe un banco con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
