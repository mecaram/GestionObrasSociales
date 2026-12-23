using System.Data;
using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class GruposService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public GruposService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<GrupoDto>> ListarAsync(
        string? busqueda, string? tipo, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Grupos.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            // Solo dígitos: busca por código. Si no, por nombre (contiene).
            consulta = int.TryParse(busqueda, out var id) && busqueda.All(char.IsDigit)
                ? consulta.Where(g => g.Id == id)
                : consulta.Where(g => g.Nombre != null && g.Nombre.Contains(busqueda));
        }

        if (!string.IsNullOrWhiteSpace(tipo))
        {
            var tipoNormalizado = TiposGrupo.Normalizar(tipo) ?? tipo.Trim();
            consulta = consulta.Where(g => g.Tipo == tipoNormalizado);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await Ordenar(consulta, orden, descendente)
            .Skip((pagina - 1) * tamanioPagina)
            .Take(tamanioPagina)
            .ToListAsync(ct);

        return new PaginaDto<GrupoDto>(elementos.Select(ADto).ToList(), total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Grupo> Ordenar(IQueryable<Grupo> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(g => g.Nombre, descendente),
            "tipo" => consulta.Por(g => g.Tipo, descendente),
            "honorariosDirecto" => consulta.Por(g => g.HonorariosDirecto, descendente),
            "gastosDirecto" => consulta.Por(g => g.GastosDirecto, descendente),
            "honorariosNoDirecto" => consulta.Por(g => g.HonorariosNoDirecto, descendente),
            "gastosNoDirecto" => consulta.Por(g => g.GastosNoDirecto, descendente),
            _ => consulta.OrderBy(g => g.Nombre),
        })
        .ThenBy(g => g.Nombre).ThenBy(g => g.Id);

    /// <summary>Todos los grupos (código y nombre), para listas desplegables.</summary>
    public async Task<IReadOnlyList<GrupoResumenDto>> ListarTodosAsync(CancellationToken ct) =>
        await _db.Grupos.AsNoTracking()
            .OrderBy(g => g.Nombre).ThenBy(g => g.Id)
            .Select(g => new GrupoResumenDto(g.Id, g.Nombre))
            .ToListAsync(ct);

    public async Task<GrupoDto?> ObtenerAsync(int idGrupo, CancellationToken ct)
    {
        var grupo = await _db.Grupos.AsNoTracking().FirstOrDefaultAsync(g => g.Id == idGrupo, ct);
        return grupo is null ? null : ADto(grupo);
    }

    public async Task<Resultado<GrupoDto>> CrearAsync(GrupoDatosDto datos, CancellationToken ct)
    {
        var error = await ValidarAsync(datos, idActual: null, nombreActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        var grupo = new Grupo();
        Copiar(datos, grupo);
        _db.Grupos.Add(grupo);
        await _db.SaveChangesAsync(ct);

        return new Resultado<GrupoDto>(ResultadoOperacion.Ok, ADto(grupo));
    }

    public async Task<Resultado<GrupoDto>> ActualizarAsync(int idGrupo, GrupoDatosDto datos, CancellationToken ct)
    {
        var grupo = await _db.Grupos.FirstOrDefaultAsync(g => g.Id == idGrupo, ct);
        if (grupo is null)
        {
            return new Resultado<GrupoDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await ValidarAsync(datos, idGrupo, grupo.Nombre, ct);
        if (error is not null)
        {
            return error;
        }

        Copiar(datos, grupo);
        await _db.SaveChangesAsync(ct);

        return new Resultado<GrupoDto>(ResultadoOperacion.Ok, ADto(grupo));
    }

    public async Task<ResultadoOperacion> EliminarAsync(int idGrupo, CancellationToken ct)
    {
        var grupo = await _db.Grupos.FirstOrDefaultAsync(g => g.Id == idGrupo, ct);
        if (grupo is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await TieneMovimientosAsync(idGrupo, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Grupos.Remove(grupo);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    private async Task<Resultado<GrupoDto>?> ValidarAsync(
        GrupoDatosDto datos, int? idActual, string? nombreActual, CancellationToken ct)
    {
        if (TiposGrupo.Normalizar(datos.Tipo) is null)
        {
            return new Resultado<GrupoDto>(
                ResultadoOperacion.DatosInvalidos,
                Detalle: $"El tipo debe ser {string.Join(", ", TiposGrupo.Todos)}.");
        }

        // Solo se controla si el nombre cambia, para no bloquear la edición de otros datos.
        var nombre = datos.Nombre.Trim();
        var cambiaNombre = !string.Equals(nombreActual?.Trim(), nombre, StringComparison.CurrentCultureIgnoreCase);
        if (cambiaNombre && await _db.Grupos.AnyAsync(g => g.Nombre == nombre && g.Id != idActual, ct))
        {
            return new Resultado<GrupoDto>(ResultadoOperacion.YaExiste, Detalle: $"Ya existe un grupo llamado \"{nombre}\".");
        }

        return null;
    }

    /// <summary>
    /// Indica si el grupo se usa en el nomenclador o en liquidaciones. Esas tablas no tienen
    /// clave foránea a Grupos, por eso se verifica a mano.
    /// </summary>
    private async Task<bool> TieneMovimientosAsync(int idGrupo, CancellationToken ct)
    {
        if (await _db.Nomenclador.AnyAsync(n => n.IdGrupo == idGrupo, ct))
        {
            return true;
        }

        var parametro = new SqlParameter("@idGrupo", SqlDbType.Int) { Value = idGrupo };
        var resultado = await _db.Database
            .SqlQueryRaw<int>(
                """
                SELECT CASE WHEN EXISTS (
                    SELECT 1 FROM dbo.LiquidacionesDetalle WHERE IdGrupo = @idGrupo
                ) THEN 1 ELSE 0 END AS [Value]
                """,
                parametro)
            .SingleAsync(ct);

        return resultado == 1;
    }

    private static void Copiar(GrupoDatosDto origen, Grupo destino)
    {
        destino.Nombre = origen.Nombre.Trim();
        destino.Tipo = TiposGrupo.Normalizar(origen.Tipo);
        // El sistema original guarda 0 cuando no hay importe.
        destino.HonorariosDirecto = origen.HonorariosDirecto ?? 0;
        destino.GastosDirecto = origen.GastosDirecto ?? 0;
        destino.HonorariosNoDirecto = origen.HonorariosNoDirecto ?? 0;
        destino.GastosNoDirecto = origen.GastosNoDirecto ?? 0;
    }

    private static GrupoDto ADto(Grupo g) => new(
        g.Id,
        g.Nombre,
        g.Tipo,
        g.HonorariosDirecto,
        g.GastosDirecto,
        g.HonorariosNoDirecto,
        g.GastosNoDirecto);
}
