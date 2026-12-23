using System.Data;
using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class MedicosService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public MedicosService(AppDbContext db)
    {
        _db = db;
    }

    public async Task<PaginaDto<MedicoDto>> ListarAsync(
        string? busqueda, int? idEspecialidad, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Medicos.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            // Solo dígitos: busca por matrícula provincial o nacional. Si no, por nombre (contiene).
            consulta = int.TryParse(busqueda, out var matricula) && busqueda.All(char.IsDigit)
                ? consulta.Where(m => m.MatriculaProvincial == matricula || m.MatriculaNacional == matricula)
                : consulta.Where(m => m.Nombre != null && m.Nombre.Contains(busqueda));
        }

        if (idEspecialidad is not null)
        {
            consulta = consulta.Where(m => m.IdEspecialidad == idEspecialidad);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await Ordenar(consulta, orden, descendente)
            .Skip((pagina - 1) * tamanioPagina)
            .Take(tamanioPagina)
            .Select(m => new { Medico = m, Especialidad = m.Especialidad != null ? m.Especialidad.Nombre : null })
            .ToListAsync(ct);

        return new PaginaDto<MedicoDto>(
            elementos.Select(x => ADto(x.Medico, x.Especialidad)).ToList(), total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Medico> Ordenar(IQueryable<Medico> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(m => m.Nombre, descendente),
            "especialidad" => consulta.Por(m => m.Especialidad!.Nombre, descendente),
            "matriculaProvincial" => consulta.Por(m => m.MatriculaProvincial, descendente),
            "matriculaNacional" => consulta.Por(m => m.MatriculaNacional, descendente),
            _ => consulta.OrderBy(m => m.Nombre),
        })
        .ThenBy(m => m.Nombre).ThenBy(m => m.Id);

    /// <summary>Todos los médicos (código y nombre), para listas desplegables.</summary>
    public async Task<IReadOnlyList<MedicoResumenDto>> ListarTodosAsync(CancellationToken ct) =>
        await _db.Medicos.AsNoTracking()
            .OrderBy(m => m.Nombre).ThenBy(m => m.Id)
            .Select(m => new MedicoResumenDto(m.Id, m.Nombre))
            .ToListAsync(ct);

    public async Task<MedicoDto?> ObtenerAsync(int idMedico, CancellationToken ct)
    {
        var x = await _db.Medicos.AsNoTracking()
            .Where(m => m.Id == idMedico)
            .Select(m => new { Medico = m, Especialidad = m.Especialidad != null ? m.Especialidad.Nombre : null })
            .FirstOrDefaultAsync(ct);
        return x is null ? null : ADto(x.Medico, x.Especialidad);
    }

    public async Task<Resultado<MedicoDto>> CrearAsync(MedicoDatosDto datos, CancellationToken ct)
    {
        var error = await ValidarAsync(datos, idMedicoActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        var medico = new Medico();
        Copiar(datos, medico);
        _db.Medicos.Add(medico);
        await _db.SaveChangesAsync(ct);

        return new Resultado<MedicoDto>(ResultadoOperacion.Ok, await ObtenerAsync(medico.Id, ct));
    }

    public async Task<Resultado<MedicoDto>> ActualizarAsync(int idMedico, MedicoDatosDto datos, CancellationToken ct)
    {
        var medico = await _db.Medicos.FirstOrDefaultAsync(m => m.Id == idMedico, ct);
        if (medico is null)
        {
            return new Resultado<MedicoDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await ValidarAsync(datos, idMedico, ct);
        if (error is not null)
        {
            return error;
        }

        Copiar(datos, medico);
        await _db.SaveChangesAsync(ct);

        return new Resultado<MedicoDto>(ResultadoOperacion.Ok, await ObtenerAsync(idMedico, ct));
    }

    public async Task<ResultadoOperacion> EliminarAsync(int idMedico, CancellationToken ct)
    {
        var medico = await _db.Medicos.FirstOrDefaultAsync(m => m.Id == idMedico, ct);
        if (medico is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await TieneMovimientosAsync(idMedico, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        _db.Medicos.Remove(medico);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>Verifica que la especialidad exista y que las matrículas no estén repetidas.</summary>
    private async Task<Resultado<MedicoDto>?> ValidarAsync(MedicoDatosDto datos, int? idMedicoActual, CancellationToken ct)
    {
        if (!await _db.Especialidades.AnyAsync(e => e.Id == datos.IdEspecialidad, ct))
        {
            return new Resultado<MedicoDto>(ResultadoOperacion.DatosInvalidos, Detalle: "La especialidad elegida no existe.");
        }

        if (datos.MatriculaProvincial is int mp &&
            await _db.Medicos.AnyAsync(m => m.MatriculaProvincial == mp && m.Id != idMedicoActual, ct))
        {
            return new Resultado<MedicoDto>(ResultadoOperacion.YaExiste, Detalle: $"Ya existe un médico con la matrícula provincial {mp}.");
        }

        if (datos.MatriculaNacional is int mn &&
            await _db.Medicos.AnyAsync(m => m.MatriculaNacional == mn && m.Id != idMedicoActual, ct))
        {
            return new Resultado<MedicoDto>(ResultadoOperacion.YaExiste, Detalle: $"Ya existe un médico con la matrícula nacional {mn}.");
        }

        return null;
    }

    /// <summary>
    /// Indica si el médico figura en liquidaciones. LiquidacionesDetalle no tiene clave
    /// foránea a Medicos, por eso se verifica a mano.
    /// </summary>
    private async Task<bool> TieneMovimientosAsync(int idMedico, CancellationToken ct)
    {
        var parametro = new SqlParameter("@idMedico", SqlDbType.Int) { Value = idMedico };

        var resultado = await _db.Database
            .SqlQueryRaw<int>(
                """
                SELECT CASE WHEN EXISTS (
                    SELECT 1 FROM dbo.LiquidacionesDetalle WHERE IdMedico = @idMedico
                ) THEN 1 ELSE 0 END AS [Value]
                """,
                parametro)
            .SingleAsync(ct);

        return resultado == 1;
    }

    private static void Copiar(MedicoDatosDto origen, Medico destino)
    {
        destino.Nombre = origen.Nombre.Trim();
        destino.IdEspecialidad = origen.IdEspecialidad;
        // El sistema original guarda 0 cuando no hay matrícula.
        destino.MatriculaProvincial = origen.MatriculaProvincial ?? 0;
        destino.MatriculaNacional = origen.MatriculaNacional ?? 0;
    }

    private static int? SinCero(int? valor) => valor is null or 0 ? null : valor;

    private static MedicoDto ADto(Medico m, string? especialidad) => new(
        m.Id,
        m.Nombre,
        SinCero(m.MatriculaProvincial),
        SinCero(m.MatriculaNacional),
        m.IdEspecialidad,
        especialidad);
}
