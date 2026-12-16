using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Services;
using Microsoft.AspNetCore.Mvc;

namespace GestionObrasSociales.Api.Controllers;

[ApiController]
[Route("api/categorias")]
public class CategoriasController : ControllerBase
{
    private readonly CategoriasService _service;

    public CategoriasController(CategoriasService service)
    {
        _service = service;
    }

    /// <summary>Todas las categorías, con la cantidad de médicos de cada una. Sirve también para listas desplegables.</summary>
    [HttpGet]
    public async Task<IReadOnlyList<CategoriaDto>> Listar(CancellationToken ct) => await _service.ListarAsync(ct);

    [HttpGet("{idCategoria}")]
    public async Task<ActionResult<CategoriaDto>> Obtener(string idCategoria, CancellationToken ct)
    {
        var categoria = await _service.ObtenerAsync(idCategoria, ct);
        return categoria is null ? NoEncontrada() : categoria;
    }

    [HttpPost]
    public async Task<ActionResult<CategoriaDto>> Crear(CategoriaCrearDto datos, CancellationToken ct)
    {
        var resultado = await _service.CrearAsync(datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok
            ? CreatedAtAction(nameof(Obtener), new { idCategoria = resultado.Valor!.IdCategoria }, resultado.Valor)
            : Error(resultado);
    }

    [HttpPut("{idCategoria}")]
    public async Task<ActionResult<CategoriaDto>> Actualizar(string idCategoria, CategoriaDatosDto datos, CancellationToken ct)
    {
        var resultado = await _service.ActualizarAsync(idCategoria, datos, ct);
        return resultado.Estado == ResultadoOperacion.Ok ? resultado.Valor! : Error(resultado);
    }

    [HttpDelete("{idCategoria}")]
    public async Task<IActionResult> Eliminar(string idCategoria, CancellationToken ct)
    {
        return await _service.EliminarAsync(idCategoria, ct) switch
        {
            ResultadoOperacion.NoEncontrado => NoEncontrada(),
            ResultadoOperacion.TieneMovimientos => Problem(
                title: "No se puede dar de baja",
                detail: "La categoría tiene médicos asignados o liquidaciones de consultas registradas.",
                statusCode: StatusCodes.Status409Conflict),
            _ => NoContent(),
        };
    }

    private ObjectResult Error(Resultado<CategoriaDto> resultado) => resultado.Estado switch
    {
        ResultadoOperacion.NoEncontrado => NoEncontrada(),
        ResultadoOperacion.YaExiste => Problem(title: "Categoría existente", detail: resultado.Detalle, statusCode: StatusCodes.Status409Conflict),
        _ => Problem(title: "Datos inválidos", detail: resultado.Detalle, statusCode: StatusCodes.Status400BadRequest),
    };

    private ObjectResult NoEncontrada() => Problem(
        title: "Categoría inexistente",
        detail: "No existe esa categoría.",
        statusCode: StatusCodes.Status404NotFound);
}
