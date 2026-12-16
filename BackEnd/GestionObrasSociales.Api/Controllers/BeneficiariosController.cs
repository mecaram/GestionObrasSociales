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

    /// <summary>Listado paginado. "busqueda" filtra por documento (si son dígitos) o por nombre.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<BeneficiarioDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] int? tipo,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, tipo, pagina, tamanioPagina, ct);
    }

    [HttpGet("{nroDoc}")]
    public async Task<ActionResult<BeneficiarioDto>> Obtener(string nroDoc, CancellationToken ct)
    {
        var beneficiario = await _service.ObtenerAsync(nroDoc, ct);
        return beneficiario is null ? NoEncontrado() : beneficiario;
    }

    [HttpPost]
    public async Task<ActionResult<BeneficiarioDto>> Crear(BeneficiarioCrearDto datos, CancellationToken ct)
    {
        var (resultado, beneficiario) = await _service.CrearAsync(datos, ct);

        return resultado == ResultadoOperacion.YaExiste
            ? Problem(
                title: "Beneficiario existente",
                detail: $"Ya existe un beneficiario con el documento {datos.NroDoc.Trim()}.",
                statusCode: StatusCodes.Status409Conflict)
            : CreatedAtAction(nameof(Obtener), new { nroDoc = beneficiario!.NroDoc }, beneficiario);
    }

    [HttpPut("{nroDoc}")]
    public async Task<ActionResult<BeneficiarioDto>> Actualizar(
        string nroDoc, BeneficiarioDatosDto datos, CancellationToken ct)
    {
        var (resultado, beneficiario) = await _service.ActualizarAsync(nroDoc, datos, ct);
        return resultado == ResultadoOperacion.NoEncontrado ? NoEncontrado() : beneficiario!;
    }

    [HttpDelete("{nroDoc}")]
    public async Task<IActionResult> Eliminar(string nroDoc, CancellationToken ct)
    {
        return await _service.EliminarAsync(nroDoc, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrado(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "El beneficiario tiene liquidaciones o pedidos de autorización registrados.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult NoEncontrado() => Problem(
        title: "Beneficiario inexistente",
        detail: "No existe un beneficiario con ese documento.",
        statusCode: StatusCodes.Status404NotFound);
}
