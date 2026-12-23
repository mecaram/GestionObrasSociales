using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/cuentas")]
public class CuentasController : ControllerBase
{
    private readonly CuentasService _service;

    public CuentasController(CuentasService service)
    {
        _service = service;
    }

    /// <summary>Listado paginado, ordenado por grupo y cuenta; filtra por texto y por grupo.</summary>
    [HttpGet]
    public async Task<ActionResult<PaginaDto<CuentaDto>>> Listar(
        [FromQuery] string? busqueda,
        [FromQuery] string? grupo,
        [FromQuery] string? orden = null,
        [FromQuery] bool descendente = false,
        [FromQuery] int pagina = 1,
        [FromQuery] int tamanioPagina = 20,
        CancellationToken ct = default)
    {
        return await _service.ListarAsync(busqueda, grupo, orden, descendente, pagina, tamanioPagina, ct);
    }

    /// <summary>Grupos ya usados en las cuentas, sin repetir.</summary>
    [HttpGet("grupos")]
    public async Task<IReadOnlyList<string>> Grupos(CancellationToken ct) => await _service.ListarGruposAsync(ct);

    /// <summary>Todas las cuentas, para listas desplegables.</summary>
    [HttpGet("todas")]
    public async Task<IReadOnlyList<CuentaDto>> Todas(CancellationToken ct) => await _service.ListarTodasAsync(ct);

    [HttpGet("{idCuenta:int}")]
    public async Task<ActionResult<CuentaDto>> Obtener(int idCuenta, CancellationToken ct)
    {
        var cuenta = await _service.ObtenerAsync(idCuenta, ct);
        return cuenta is null ? NoEncontrada() : cuenta;
    }

    [HttpPost]
    public async Task<ActionResult<CuentaDto>> Crear(CuentaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idCuenta = resultado.Valor!.IdCuenta }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idCuenta:int}")]
    public async Task<ActionResult<CuentaDto>> Actualizar(int idCuenta, CuentaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idCuenta, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idCuenta:int}")]
    public async Task<IActionResult> Eliminar(int idCuenta, CancellationToken ct)
    {
        return await _service.EliminarAsync(idCuenta, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrada(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "La cuenta está asignada a bancos. Cambiales la cuenta primero.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<CuentaDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrada(),
        ResultadoOperacion.YaExiste => Problem(title: "Cuenta repetida", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrada() => Problem(
        title: "Cuenta inexistente",
        detail: "No existe una cuenta con ese código.",
        statusCode: StatusCodes.Status404NotFound);
}
