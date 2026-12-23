using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class FamiliaresService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public FamiliaresService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Listado paginado, ordenado por beneficiario y familiar. La búsqueda va por documento (solo dígitos,
    /// prefijo) o por palabras del nombre, del beneficiario o del familiar; se puede filtrar por beneficiario.
    /// </summary>
    public async Task<PaginaDto<FamiliarDto>> ListarAsync(
        string? busqueda, int? idBeneficiario, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = Proyectar(_db.Familiares.AsNoTracking());

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            if (busqueda.All(char.IsDigit))
            {
                consulta = consulta.Where(f =>
                    (f.BeneficiarioNroDoc != null && f.BeneficiarioNroDoc.StartsWith(busqueda)) ||
                    (f.FamiliarNroDoc != null && f.FamiliarNroDoc.StartsWith(busqueda)));
            }
            else
            {
                foreach (var palabra in busqueda.Split(' ', StringSplitOptions.RemoveEmptyEntries))
                {
                    consulta = consulta.Where(f =>
                        (f.Beneficiario != null && f.Beneficiario.Contains(palabra)) ||
                        (f.Familiar != null && f.Familiar.Contains(palabra)));
                }
            }
        }

        if (idBeneficiario is not null)
        {
            consulta = consulta.Where(f => f.IdBeneficiario == idBeneficiario);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = (await Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina)
                .ToListAsync(ct))
            .Select(ADto)
            .ToList();

        return new PaginaDto<FamiliarDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "beneficiario".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<FilaFamiliar> Ordenar(IQueryable<FilaFamiliar> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "beneficiario" => consulta.Por(f => f.Beneficiario, descendente),
            "familiar" => consulta.Por(f => f.Familiar, descendente),
            "parentesco" => consulta.Por(f => f.Parentesco, descendente),
            _ => consulta.OrderBy(f => f.Beneficiario),
        })
        .ThenBy(f => f.Beneficiario).ThenBy(f => f.Familiar).ThenBy(f => f.Id);

    /// <summary>Parentescos ya cargados, para sugerirlos en el formulario.</summary>
    public async Task<IReadOnlyList<string>> ListarParentescosAsync(CancellationToken ct) =>
        await _db.Familiares.AsNoTracking()
            .Where(f => f.Parentesco != null && f.Parentesco != "")
            .Select(f => f.Parentesco!)
            .Distinct()
            .OrderBy(p => p)
            .ToListAsync(ct);

    public async Task<FamiliarDto?> ObtenerAsync(int id, CancellationToken ct)
    {
        var fila = await Proyectar(_db.Familiares.AsNoTracking().Where(f => f.Id == id)).FirstOrDefaultAsync(ct);
        return fila is null ? null : ADto(fila);
    }

    public async Task<Resultado<FamiliarDto>> CrearAsync(FamiliarDatosDto datos, CancellationToken ct)
    {
        var familiar = new Familiar();
        var error = await CompletarAsync(familiar, datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        _db.Familiares.Add(familiar);
        await _db.SaveChangesAsync(ct);

        return new Resultado<FamiliarDto>(ResultadoOperacion.Ok, await ObtenerAsync(familiar.Id, ct));
    }

    public async Task<Resultado<FamiliarDto>> ActualizarAsync(int id, FamiliarDatosDto datos, CancellationToken ct)
    {
        var familiar = await _db.Familiares.FirstOrDefaultAsync(f => f.Id == id, ct);
        if (familiar is null)
        {
            return new Resultado<FamiliarDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await CompletarAsync(familiar, datos, id, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<FamiliarDto>(ResultadoOperacion.Ok, await ObtenerAsync(familiar.Id, ct));
    }

    /// <summary>La baja borra solo el vínculo; los dos beneficiarios quedan.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int id, CancellationToken ct)
    {
        var familiar = await _db.Familiares.FirstOrDefaultAsync(f => f.Id == id, ct);
        if (familiar is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        _db.Familiares.Remove(familiar);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>
    /// Valida y copia los datos: los dos beneficiarios tienen que existir y ser distintos, y el mismo
    /// familiar no puede cargarse dos veces para el mismo beneficiario.
    /// </summary>
    private async Task<Resultado<FamiliarDto>?> CompletarAsync(
        Familiar familiar, FamiliarDatosDto datos, int? idActual, CancellationToken ct)
    {
        var idBeneficiario = datos.IdBeneficiario!.Value;
        var idFamiliar = datos.IdFamiliar!.Value;

        if (idBeneficiario == idFamiliar)
        {
            return Invalido("El familiar tiene que ser una persona distinta del beneficiario.");
        }

        if (!await _db.Beneficiarios.AnyAsync(b => b.Id == idBeneficiario, ct))
        {
            return Invalido("El beneficiario elegido no existe.");
        }

        if (!await _db.Beneficiarios.AnyAsync(b => b.Id == idFamiliar, ct))
        {
            return Invalido("El familiar elegido no existe como beneficiario.");
        }

        if (await _db.Familiares.AnyAsync(f => f.IdBeneficiario == idBeneficiario && f.IdFamiliar == idFamiliar && f.Id != idActual, ct))
        {
            return new Resultado<FamiliarDto>(
                ResultadoOperacion.YaExiste,
                Detalle: "Ese familiar ya está cargado para el beneficiario. Modificá el que existe.");
        }

        familiar.IdBeneficiario = idBeneficiario;
        familiar.IdFamiliar = idFamiliar;
        familiar.Parentesco = string.IsNullOrWhiteSpace(datos.Parentesco) ? null : datos.Parentesco.Trim();
        return null;
    }

    private static Resultado<FamiliarDto> Invalido(string detalle) =>
        new(ResultadoOperacion.DatosInvalidos, Detalle: detalle);

    /// <summary>
    /// Une los dos beneficiarios a mano (no hay claves foráneas). Devuelve una fila con propiedades,
    /// y no el DTO, para que EF pueda seguir filtrando y ordenando sobre ella en SQL.
    /// </summary>
    private IQueryable<FilaFamiliar> Proyectar(IQueryable<Familiar> consulta) =>
        from f in consulta
        join b in _db.Beneficiarios on f.IdBeneficiario equals (int?)b.Id into bs
        from b in bs.DefaultIfEmpty()
        join fa in _db.Beneficiarios on f.IdFamiliar equals fa.Id into fas
        from fa in fas.DefaultIfEmpty()
        select new FilaFamiliar
        {
            Id = f.Id,
            IdBeneficiario = f.IdBeneficiario,
            Beneficiario = b != null ? b.Nombre : null,
            BeneficiarioNroDoc = b != null ? b.NroDoc : null,
            IdFamiliar = f.IdFamiliar,
            Familiar = fa != null ? fa.Nombre : null,
            FamiliarNroDoc = fa != null ? fa.NroDoc : null,
            FamiliarFechaNacimiento = fa != null ? fa.FechaNacimiento : null,
            Parentesco = f.Parentesco,
        };

    private static FamiliarDto ADto(FilaFamiliar f) => new(
        f.Id,
        f.IdBeneficiario,
        f.Beneficiario,
        f.BeneficiarioNroDoc,
        f.IdFamiliar,
        f.Familiar,
        f.FamiliarNroDoc,
        f.FamiliarFechaNacimiento,
        f.Parentesco);

    private sealed class FilaFamiliar
    {
        public int Id { get; init; }
        public int? IdBeneficiario { get; init; }
        public string? Beneficiario { get; init; }
        public string? BeneficiarioNroDoc { get; init; }
        public int IdFamiliar { get; init; }
        public string? Familiar { get; init; }
        public string? FamiliarNroDoc { get; init; }
        public DateOnly? FamiliarFechaNacimiento { get; init; }
        public string? Parentesco { get; init; }
    }
}
