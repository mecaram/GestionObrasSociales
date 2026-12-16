using System.Data;
using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class CategoriasService
{
    private readonly AppDbContext _db;

    public CategoriasService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>Todas las categorías (son pocas: una por letra), con la cantidad de médicos de cada una.</summary>
    public async Task<IReadOnlyList<CategoriaDto>> ListarAsync(CancellationToken ct) =>
        await ADto(_db.Categorias.AsNoTracking().OrderBy(c => c.Id)).ToListAsync(ct);

    public async Task<CategoriaDto?> ObtenerAsync(string idCategoria, CancellationToken ct)
    {
        var id = Normalizar(idCategoria);
        return await ADto(_db.Categorias.AsNoTracking().Where(c => c.Id == id)).FirstOrDefaultAsync(ct);
    }

    public async Task<Resultado<CategoriaDto>> CrearAsync(CategoriaCrearDto datos, CancellationToken ct)
    {
        var id = Normalizar(datos.IdCategoria);
        if (await _db.Categorias.AnyAsync(c => c.Id == id, ct))
        {
            return new Resultado<CategoriaDto>(ResultadoOperacion.YaExiste, Detalle: $"Ya existe la categoría {id}.");
        }

        _db.Categorias.Add(new Categoria { Id = id, Diferenciado = datos.Diferenciado ?? 0 });

        try
        {
            await _db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException ex) when (ex.InnerException is SqlException { Number: 2627 or 2601 })
        {
            // Otro usuario la dio de alta entre la verificación y el guardado.
            return new Resultado<CategoriaDto>(ResultadoOperacion.YaExiste, Detalle: $"Ya existe la categoría {id}.");
        }

        return new Resultado<CategoriaDto>(ResultadoOperacion.Ok, await ObtenerAsync(id, ct));
    }

    public async Task<Resultado<CategoriaDto>> ActualizarAsync(string idCategoria, CategoriaDatosDto datos, CancellationToken ct)
    {
        var id = Normalizar(idCategoria);
        var categoria = await _db.Categorias.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (categoria is null)
        {
            return new Resultado<CategoriaDto>(ResultadoOperacion.NoEncontrado);
        }

        categoria.Diferenciado = datos.Diferenciado ?? 0;
        await _db.SaveChangesAsync(ct);

        return new Resultado<CategoriaDto>(ResultadoOperacion.Ok, await ObtenerAsync(id, ct));
    }

    public async Task<ResultadoOperacion> EliminarAsync(string idCategoria, CancellationToken ct)
    {
        var id = Normalizar(idCategoria);
        var categoria = await _db.Categorias.FirstOrDefaultAsync(c => c.Id == id, ct);
        if (categoria is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await TieneMovimientosAsync(id, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Categorias.Remove(categoria);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>
    /// Indica si la categoría la tiene algún médico o figura en liquidaciones de consultas.
    /// Esas tablas no tienen clave foránea a Categorias, por eso se verifica a mano.
    /// </summary>
    private async Task<bool> TieneMovimientosAsync(string idCategoria, CancellationToken ct)
    {
        if (await _db.Medicos.AnyAsync(m => m.IdCategoria == idCategoria, ct))
        {
            return true;
        }

        var parametro = new SqlParameter("@idCategoria", SqlDbType.Char, 1) { Value = idCategoria };
        var resultado = await _db.Database
            .SqlQueryRaw<int>(
                """
                SELECT CASE WHEN EXISTS (
                    SELECT 1 FROM dbo.LiquidacionesConsultasDetalle WHERE Lcd_IdCategoria = @idCategoria
                ) THEN 1 ELSE 0 END AS [Value]
                """,
                parametro)
            .SingleAsync(ct);

        return resultado == 1;
    }

    private static string Normalizar(string idCategoria) => idCategoria.Trim().ToUpperInvariant();

    private IQueryable<CategoriaDto> ADto(IQueryable<Categoria> consulta) =>
        consulta.Select(c => new CategoriaDto(
            c.Id,
            c.Diferenciado,
            _db.Medicos.Count(m => m.IdCategoria == c.Id)));
}
