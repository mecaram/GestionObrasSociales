using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/cierres")]
public class CierresController : ControllerBase
{
    private readonly CierresService _service;

    public CierresController(CierresService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, del más nuevo al más viejo.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<CierreDto>>> Listar(
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Abre un cierre nuevo con la fecha y hora actuales y cierra el que estaba activo.</summary>
    [HttpPost]
    public async Task<ActionResult<CierreDto>> Abrir(CancellationToken ct) =>
        StatusCode(StatusCodes.Status201Created, await _service.AbrirAsync(ct));

    /// <summary>Cierra un cierre abierto; 409 si ya estaba cerrado.</summary>
    [HttpPost("{idCierre:int}/cerrar")]
    public async Task<ActionResult<CierreDto>> Cerrar(int idCierre, CancellationToken ct)
    {
        var resultado = await _service.CerrarAsync(idCierre, ct);
        return resultado.Estado switch
        {
            ResultadoOperacion.Ok => resultado.Valor!,
            ResultadoOperacion.NoEncontrado => Problem(
                title: "Cierre inexistente", detail: "No existe un cierre con ese número.", statusCode: StatusCodes.Status404NotFound),
            _ => Problem(title: "Cierre cerrado", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        };
    }

    /// <summary>Cierre activo; 409 si no hay ninguno o hay más de uno.</summary>
    [HttpGet("activo")]
    public async Task<ActionResult<CierreDto>> Activo(CancellationToken ct)
    {
        var resultado = await _service.ObtenerActivoAsync(ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? resultado.Valor!
            : Problem(title: "Sin cierre activo", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict);
    }
}
