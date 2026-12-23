using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/familiares")]
public class FamiliaresController : ControllerBase
{
    private readonly FamiliaresService _service;

    public FamiliaresController(FamiliaresService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado; busca por documento o por apellido y nombre, y filtra por beneficiario.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<FamiliarDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int? idBeneficiario,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, idBeneficiario, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Parentescos ya cargados.</summary>
    [HttpGet("parentescos")]
    public async Task<IReadOnlyList<string>> Parentescos(CancellationToken ct) => await _service.ListarParentescosAsync(ct);

    [HttpGet("{id:int}")]
    public async Task<ActionResult<FamiliarDto>> Obtener(int id, CancellationToken ct)
    {
        var familiar = await _service.ObtenerAsync(id, ct);
        return familiar is null ? NoEncontrado() : familiar;
    }

    [HttpPost]
    public async Task<ActionResult<FamiliarDto>> Crear(FamiliarDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { id = resultado.Valor!.Id }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<FamiliarDto>> Actualizar(int id, FamiliarDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(id, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Eliminar(int id, CancellationToken ct)
    {
        return await _service.EliminarAsync(id, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<FamiliarDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Familiar repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Familiar inexistente",
        detail: "No existe un vínculo familiar con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
