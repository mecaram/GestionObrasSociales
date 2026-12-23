using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/beneficiarios")]
public class BeneficiariosController : ControllerBase
{
    private readonly BeneficiariosService _service;

    public BeneficiariosController(BeneficiariosService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado. "busqueda" filtra por documento (si son dígitos) o por nombre; obraSocial, sindicato y panteon, solo adheridos.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<BeneficiarioDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int? tipo,
        [FromQuery] bool obraSocial,
        [FromQuery] bool sindicato,
        [FromQuery] bool panteon,
        [FromQuery] bool repetidos,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, tipo, obraSocial, sindicato, panteon, repetidos, orden, descendente, pagina, tamanioPagina, ct);
    }

    [HttpGet("{idBeneficiario:int}")]
    public async Task<ActionResult<BeneficiarioDto>> Obtener(int idBeneficiario, CancellationToken ct)
    {
        var beneficiario = await _service.ObtenerAsync(idBeneficiario, ct);
        return beneficiario is null ? NoEncontrado() : beneficiario;
    }

    [HttpPost]
    public async Task<ActionResult<BeneficiarioDto>> Crear(BeneficiarioDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idBeneficiario = resultado.Valor!.IdBeneficiario }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idBeneficiario:int}")]
    public async Task<ActionResult<BeneficiarioDto>> Actualizar(
        int idBeneficiario, BeneficiarioDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idBeneficiario, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idBeneficiario:int}")]
    public async Task<IActionResult> Eliminar(int idBeneficiario, CancellationToken ct)
    {
        return await _service.EliminarAsync(idBeneficiario, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "El beneficiario tiene liquidaciones registradas.",
                statusCode: StatusCodes.Status409Conflict),
            ResultadoOperacion.TieneDependientes => Problem(
                title: "No se puede dar de baja",
                detail: "El beneficiario figura en Familiares (tiene familiares o es familiar de otro beneficiario). Quitá esos vínculos primero.",
                statusCode: StatusCodes.Status409Conflict),
            ResultadoOperacion.TieneCobranzas => Problem(
                title: "No se puede dar de baja",
                detail: "El beneficiario tiene cobranzas de suscripciones registradas.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<BeneficiarioDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrado(),
        ResultadoOperacion.YaExiste => Problem(title: "Documento repetido", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        ResultadoOperacion.TieneMovimientos => Problem(title: "No se puede modificar", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrado() => Problem(
        title: "Beneficiario inexistente",
        detail: "No existe ese beneficiario.",
        statusCode: StatusCodes.Status404NotFound);
}
