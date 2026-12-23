using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/proveedores")]
public class ProveedoresController : ControllerBase
{
    private readonly ProveedoresService _service;

    public ProveedoresController(ProveedoresService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, ordenado por nombre.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<ProveedorDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Todos los proveedores, para listas desplegables.</summary>
    [HttpGet("todos")]
    public async Task<IReadOnlyList<ProveedorDto>> Todos(CancellationToken ct) => await _service.ListarTodosAsync(ct);

    [HttpGet("{idProveedor:int}")]
    public async Task<ActionResult<ProveedorDto>> Obtener(int idProveedor, CancellationToken ct)
    {
        var proveedor = await _service.ObtenerAsync(idProveedor, ct);
        return proveedor is null ? NoEncontrado() : proveedor;
    }

    [HttpPost]
    public async Task<ActionResult<ProveedorDto>> Crear(ProveedorDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idProveedor = resultado.Valor!.IdProveedor }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idProveedor:int}")]
    public async Task<ActionResult<ProveedorDto>> Actualizar(int idProveedor, ProveedorDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idProveedor, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idProveedor:int}")]
    public async Task<IActionResult> Eliminar(int idProveedor, CancellationToken ct)
    {
        return await _service.EliminarAsync(idProveedor, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<ProveedorDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Proveedor repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Proveedor inexistente",
        detail: "No existe un proveedor con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
