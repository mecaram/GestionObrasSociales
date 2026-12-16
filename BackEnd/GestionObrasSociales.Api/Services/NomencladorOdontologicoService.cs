using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

/// <summary>
/// Nomenclador odontológico. Total (Arancel + Diferenciado) y Fecha (última modificación)
/// los calcula la API. No hay tablas de liquidaciones odontológicas, así que la baja no
/// tiene control de movimientos.
/// </summary>
public class NomencladorOdontologicoService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public NomencladorOdontologicoService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<PracticaOdontologicaDto>> ListarAsync(
        string? busqueda, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.NomencladorOdontologico.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            // Solo dígitos: busca por código (prefijo). Si no, por nombre (contiene).
            consulta = busqueda.All(char.IsDigit)
                ? consulta.Where(p => p.Codigo != null && p.Codigo.StartsWith(busqueda))
                : consulta.Where(p => p.Nombre != null && p.Nombre.Contains(busqueda));
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await consulta
            .OrderBy(p => p.Codigo).ThenBy(p => p.Id)
            .Skip((pagina - 1) * tamanioPagina)
            .Take(tamanioPagina)
            .ToListAsync(ct);

        return new PaginaDto<PracticaOdontologicaDto>(elementos.Select(ADto).ToList(), total, pagina, tamanioPagina);
    }

    public async Task<PracticaOdontologicaDto?> ObtenerAsync(int idPractica, CancellationToken ct)
    {
        var practica = await _db.NomencladorOdontologico.AsNoTracking().FirstOrDefaultAsync(p => p.Id == idPractica, ct);
        return practica is null ? null : ADto(practica);
    }

    public async Task<Resultado<PracticaOdontologicaDto>> CrearAsync(PracticaOdontologicaDatosDto datos, CancellationToken ct)
    {
        var error = await ValidarAsync(datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        var practica = new PracticaOdontologica();
        Copiar(datos, practica);
        _db.NomencladorOdontologico.Add(practica);
        await _db.SaveChangesAsync(ct);

        return new Resultado<PracticaOdontologicaDto>(ResultadoOperacion.Ok, ADto(practica));
    }

    public async Task<Resultado<PracticaOdontologicaDto>> ActualizarAsync(
        int idPractica, PracticaOdontologicaDatosDto datos, CancellationToken ct)
    {
        var practica = await _db.NomencladorOdontologico.FirstOrDefaultAsync(p => p.Id == idPractica, ct);
        if (practica is null)
        {
            return new Resultado<PracticaOdontologicaDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await ValidarAsync(datos, idPractica, ct);
        if (error is not null)
        {
            return error;
        }

        Copiar(datos, practica);
        await _db.SaveChangesAsync(ct);

        return new Resultado<PracticaOdontologicaDto>(ResultadoOperacion.Ok, ADto(practica));
    }

    public async Task<ResultadoOperacion> EliminarAsync(int idPractica, CancellationToken ct)
    {
        var practica = await _db.NomencladorOdontologico.FirstOrDefaultAsync(p => p.Id == idPractica, ct);
        if (practica is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        _db.NomencladorOdontologico.Remove(practica);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    private async Task<Resultado<PracticaOdontologicaDto>?> ValidarAsync(
        PracticaOdontologicaDatosDto datos, int? idActual, CancellationToken ct)
    {
        var codigo = datos.Codigo.Trim();
        if (await _db.NomencladorOdontologico.AnyAsync(p => p.Codigo == codigo && p.Id != idActual, ct))
        {
            return new Resultado<PracticaOdontologicaDto>(
                ResultadoOperacion.YaExiste, Detalle: $"Ya existe una práctica odontológica con el código {codigo}.");
        }

        return null;
    }

    private static void Copiar(PracticaOdontologicaDatosDto origen, PracticaOdontologica destino)
    {
        destino.Codigo = origen.Codigo.Trim();
        destino.Nombre = origen.Nombre.Trim();
        destino.Arancel = origen.Arancel ?? 0;
        destino.Diferenciado = origen.Diferenciado ?? 0;
        destino.Total = destino.Arancel + destino.Diferenciado;
        destino.Fecha = DateTime.Now;
    }

    private static PracticaOdontologicaDto ADto(PracticaOdontologica p) =>
        new(p.Id, p.Codigo, p.Nombre, p.Arancel, p.Diferenciado, p.Total, p.Fecha);
}
