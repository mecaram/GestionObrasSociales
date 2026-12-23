using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/empresas")]
public class EmpresasController : ControllerBase
{
    private readonly EmpresasService _service;

    public EmpresasController(EmpresasService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, ordenado por nombre; filtra por CUIT o nombre y por localidad.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<EmpresaDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int? idLocalidad,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, idLocalidad, orden, descendente, pagina, tamanioPagina, ct);
    }

    [HttpGet("{idEmpresa:int}")]
    public async Task<ActionResult<EmpresaDto>> Obtener(int idEmpresa, CancellationToken ct)
    {
        var empresa = await _service.ObtenerAsync(idEmpresa, ct);
        return empresa is null ? NoEncontrada() : empresa;
    }

    [HttpPost]
    public async Task<ActionResult<EmpresaDto>> Crear(EmpresaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idEmpresa = resultado.Valor!.IdEmpresa }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idEmpresa:int}")]
    public async Task<ActionResult<EmpresaDto>> Actualizar(int idEmpresa, EmpresaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idEmpresa, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idEmpresa:int}")]
    public async Task<IActionResult> Eliminar(int idEmpresa, CancellationToken ct)
    {
        return await _service.EliminarAsync(idEmpresa, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrada(),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<EmpresaDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrada(),
        ResultadoOperacion.YaExiste => Problem(title: "Empresa repetida", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrada() => Problem(
        title: "Empresa inexistente",
        detail: "No existe una empresa con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
