using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/nomenclador")]
public class NomencladorController : ControllerBase
{
    private readonly NomencladorService _service;

    public NomencladorController(NomencladorService service)
    {
        _service = service;
    }

    /// <summary>
    /// Listado paginado. "busqueda" filtra por código (si son dígitos) o por nombre;
    /// "tipoPractica" filtra por Medica u Odontologica; "repetidos=true" muestra solo las prácticas cuyo código está repetido.
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<PracticaNomencladorDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int? idGrupo,
        [FromQuery] string? tipoPractica,
        [FromQuery] bool repetidos = false,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, idGrupo, tipoPractica, repetidos, orden, descendente, pagina, tamanioPagina, ct);
    }

    [HttpGet("{idPractica:int}")]
    public async Task<ActionResult<PracticaNomencladorDto>> Obtener(int idPractica, CancellationToken ct)
    {
        var practica = await _service.ObtenerAsync(idPractica, ct);
        return practica is null ? NoEncontrada() : practica;
    }

    [HttpPost]
    public async Task<ActionResult<PracticaNomencladorDto>> Crear(PracticaNomencladorDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idPractica = resultado.Valor!.IdPractica }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idPractica:int}")]
    public async Task<ActionResult<PracticaNomencladorDto>> Actualizar(
        int idPractica, PracticaNomencladorDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idPractica, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idPractica:int}")]
    public async Task<IActionResult> Eliminar(int idPractica, CancellationToken ct)
    {
        return await _service.EliminarAsync(idPractica, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrada(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "Hay liquidaciones registradas con el código de esta práctica.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<PracticaNomencladorDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrada(),
        ResultadoOperacion.YaExiste => Problem(title: "Código repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        ResultadoOperacion.TieneMovimientos => Problem(title: "No se puede modificar", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrada() => Problem(
        title: "Práctica inexistente",
        detail: "No existe esa práctica en el nomenclador.",
        statusCode: StatusCodes.Status404NotFound);
}
