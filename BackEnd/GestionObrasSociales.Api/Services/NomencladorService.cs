using System.Data;
using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

/// <summary>
/// Nomenclador médico. En la base hay códigos repetidos (la clave es Id), así que cada
/// práctica se maneja por su Id y el listado marca los códigos repetidos.
/// </summary>
public class NomencladorService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public NomencladorService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<PracticaNomencladorDto>> ListarAsync(
        string? busqueda, int? idGrupo, string? tipoPractica, bool soloRepetidos, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Nomenclador.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            if (busqueda.All(char.IsDigit))
            {
                // Solo dígitos: busca por código (prefijo).
                consulta = consulta.Where(p => p.Codigo != null && p.Codigo.StartsWith(busqueda));
            }
            else
            {
                // Por nombre: cada palabra tiene que estar en el nombre, en cualquier orden.
                foreach (var palabra in busqueda.Split(' ', StringSplitOptions.RemoveEmptyEntries))
                {
                    consulta = consulta.Where(p => p.Nombre != null && p.Nombre.Contains(palabra));
                }
            }
        }

        if (idGrupo is not null)
        {
            consulta = consulta.Where(p => p.IdGrupo == idGrupo);
        }

        if (!string.IsNullOrWhiteSpace(tipoPractica))
        {
            var tipo = TiposPractica.Normalizar(tipoPractica) ?? tipoPractica.Trim();
            consulta = consulta.Where(p => p.TipoPractica == tipo);
        }

        if (soloRepetidos)
        {
            // Otra práctica con el mismo código o con el mismo nombre.
            consulta = consulta.Where(p =>
                (p.Codigo != null && _db.Nomenclador.Count(o => o.Codigo == p.Codigo) > 1) ||
                (p.Nombre != null && _db.Nomenclador.Count(o => o.Nombre == p.Nombre) > 1));
        }

        var total = await consulta.CountAsync(ct);

        // Con el filtro de repetidos se ordena por nombre, para que queden juntas las prácticas que se repiten.
        var elementos = await ADto(Ordenar(consulta, soloRepetidos ? orden ?? "nombre" : orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<PracticaNomencladorDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "codigo".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<PracticaNomenclador> Ordenar(IQueryable<PracticaNomenclador> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "codigo" => consulta.Por(p => p.Codigo, descendente),
            "nombre" => consulta.Por(p => p.Nombre, descendente),
            "tipo" => consulta.Por(p => p.TipoPractica, descendente),
            "grupo" => consulta.Por(p => p.Grupo!.Nombre, descendente),
            "honorarios" => consulta.Por(p => p.Honorarios, descendente),
            "gastos" => consulta.Por(p => p.Gastos, descendente),
            _ => consulta.OrderBy(p => p.Codigo),
        })
        .ThenBy(p => p.Codigo).ThenBy(p => p.Nombre).ThenBy(p => p.Id);

    public async Task<PracticaNomencladorDto?> ObtenerAsync(int idPractica, CancellationToken ct) =>
        await ADto(_db.Nomenclador.AsNoTracking().Where(p => p.Id == idPractica)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<PracticaNomencladorDto>> CrearAsync(PracticaNomencladorDatosDto datos, CancellationToken ct)
    {
        var error = await ValidarAsync(datos, practica: null, ct);
        if (error is not null)
        {
            return error;
        }

        var practica = new PracticaNomenclador();
        Copiar(datos, practica);
        _db.Nomenclador.Add(practica);
        await _db.SaveChangesAsync(ct);

        return new Resultado<PracticaNomencladorDto>(ResultadoOperacion.Ok, await ObtenerAsync(practica.Id, ct));
    }

    public async Task<Resultado<PracticaNomencladorDto>> ActualizarAsync(
        int idPractica, PracticaNomencladorDatosDto datos, CancellationToken ct)
    {
        var practica = await _db.Nomenclador.FirstOrDefaultAsync(p => p.Id == idPractica, ct);
        if (practica is null)
        {
            return new Resultado<PracticaNomencladorDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await ValidarAsync(datos, practica, ct);
        if (error is not null)
        {
            return error;
        }

        Copiar(datos, practica);
        await _db.SaveChangesAsync(ct);

        return new Resultado<PracticaNomencladorDto>(ResultadoOperacion.Ok, await ObtenerAsync(idPractica, ct));
    }

    public async Task<ResultadoOperacion> EliminarAsync(int idPractica, CancellationToken ct)
    {
        var practica = await _db.Nomenclador.FirstOrDefaultAsync(p => p.Id == idPractica, ct);
        if (practica is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await QuedariaLiquidacionSinCodigoAsync(practica, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Nomenclador.Remove(practica);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    private async Task<Resultado<PracticaNomencladorDto>?> ValidarAsync(
        PracticaNomencladorDatosDto datos, PracticaNomenclador? practica, CancellationToken ct)
    {
        if (TiposPractica.Normalizar(datos.TipoPractica) is null)
        {
            return new Resultado<PracticaNomencladorDto>(
                ResultadoOperacion.DatosInvalidos, Detalle: "El tipo de práctica debe ser Medica u Odontologica.");
        }

        if (!await _db.Grupos.AnyAsync(g => g.Id == datos.IdGrupo, ct))
        {
            return new Resultado<PracticaNomencladorDto>(ResultadoOperacion.DatosInvalidos, Detalle: "El grupo elegido no existe.");
        }

        // El código solo se controla si cambia: los códigos ya repetidos en la base se pueden
        // seguir editando, pero no se crean repetidos nuevos.
        var codigo = datos.Codigo.Trim();
        if (codigo == practica?.Codigo)
        {
            return null;
        }

        if (await _db.Nomenclador.AnyAsync(p => p.Codigo == codigo, ct))
        {
            return new Resultado<PracticaNomencladorDto>(
                ResultadoOperacion.YaExiste, Detalle: $"Ya existe una práctica con el código {codigo}.");
        }

        if (practica is not null && await QuedariaLiquidacionSinCodigoAsync(practica, ct))
        {
            return new Resultado<PracticaNomencladorDto>(
                ResultadoOperacion.TieneMovimientos,
                Detalle: $"No se puede cambiar el código: hay liquidaciones registradas con el código {practica.Codigo}.");
        }

        return null;
    }

    /// <summary>
    /// Indica si quitar esta práctica (o cambiarle el código) dejaría liquidaciones con un código
    /// que ya no está en el nomenclador. Si otra práctica tiene el mismo código, no pasa.
    /// LiquidacionesDetalle guarda el código y no tiene clave foránea, por eso se verifica a mano.
    /// </summary>
    private async Task<bool> QuedariaLiquidacionSinCodigoAsync(PracticaNomenclador practica, CancellationToken ct)
    {
        if (practica.Codigo is null ||
            await _db.Nomenclador.AnyAsync(p => p.Codigo == practica.Codigo && p.Id != practica.Id, ct))
        {
            return false;
        }

        var parametro = new SqlParameter("@codigo", SqlDbType.VarChar, 10) { Value = practica.Codigo };
        var resultado = await _db.Database
            .SqlQueryRaw<int>(
                """
                SELECT CASE WHEN EXISTS (
                    SELECT 1 FROM dbo.LiquidacionesDetalle WHERE IdCodigo = @codigo
                ) THEN 1 ELSE 0 END AS [Value]
                """,
                parametro)
            .SingleAsync(ct);

        return resultado == 1;
    }

    private static void Copiar(PracticaNomencladorDatosDto origen, PracticaNomenclador destino)
    {
        destino.Codigo = origen.Codigo.Trim();
        destino.Nombre = origen.Nombre.Trim();
        destino.IdGrupo = origen.IdGrupo;
        destino.TipoPractica = TiposPractica.Normalizar(origen.TipoPractica);
        // El sistema original guarda 0 cuando no hay valor.
        destino.Honorarios = Math.Round(origen.Honorarios ?? 0, 2);
        destino.Gastos = Math.Round(origen.Gastos ?? 0, 2);
    }

    private IQueryable<PracticaNomencladorDto> ADto(IQueryable<PracticaNomenclador> consulta) =>
        consulta.Select(p => new PracticaNomencladorDto(
            p.Id,
            p.Codigo,
            p.Nombre,
            p.IdGrupo,
            p.Grupo != null ? p.Grupo.Nombre : null,
            p.Honorarios,
            p.Gastos,
            p.TipoPractica,
            p.Codigo != null && _db.Nomenclador.Count(o => o.Codigo == p.Codigo) > 1,
            p.Nombre != null && _db.Nomenclador.Count(o => o.Nombre == p.Nombre) > 1));
}
