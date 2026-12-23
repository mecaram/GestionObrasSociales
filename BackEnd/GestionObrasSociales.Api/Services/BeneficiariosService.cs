using System.Data;
using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class BeneficiariosService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public BeneficiariosService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Listado paginado. obraSocial, sindicato y panteon dejan solo los adheridos a cada uno; si se piden varios,
    /// tienen que estar adheridos a todos.
    /// </summary>
    public async Task<PaginaDto<BeneficiarioDto>> ListarAsync(
        string? busqueda, int? tipo, bool obraSocial, bool sindicato, bool panteon, bool repetidos, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Beneficiarios.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            if (busqueda.All(char.IsDigit))
            {
                // Solo dígitos: busca por documento (prefijo).
                consulta = consulta.Where(b => b.NroDoc.StartsWith(busqueda));
            }
            else
            {
                // Por nombre: cada palabra tiene que estar en el nombre, en cualquier orden
                // ("alma brown" encuentra "Brown Alma Agustina").
                foreach (var palabra in busqueda.Split(' ', StringSplitOptions.RemoveEmptyEntries))
                {
                    consulta = consulta.Where(b => b.Nombre != null && b.Nombre.Contains(palabra));
                }
            }
        }

        if (tipo is not null)
        {
            consulta = consulta.Where(b => b.TipoBeneficiario == tipo);
        }

        if (obraSocial)
        {
            consulta = consulta.Where(b => b.ObraSocial == true);
        }

        if (sindicato)
        {
            consulta = consulta.Where(b => b.Sindicato == true);
        }

        if (panteon)
        {
            consulta = consulta.Where(b => b.Panteon == true);
        }

        if (repetidos)
        {
            // Otro beneficiario con el mismo documento o con el mismo apellido y nombres (sin distinguir
            // mayúsculas, según la intercalación de la base).
            consulta = consulta.Where(b =>
                _db.Beneficiarios.Count(o => o.NroDoc == b.NroDoc) > 1 ||
                (b.Nombre != null && _db.Beneficiarios.Count(o => o.Nombre == b.Nombre) > 1));
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await Ordenar(consulta, orden, descendente)
            .Skip((pagina - 1) * tamanioPagina)
            .Take(tamanioPagina)
            .ToListAsync(ct);

        var (documentos, nombres) = await RepetidosAsync(elementos, ct);
        var dtos = elementos
            .Select(b => ADto(b) with
            {
                DocumentoRepetido = documentos.Contains(b.NroDoc.Trim()),
                NombreRepetido = b.Nombre is not null && nombres.Contains(b.Nombre.Trim()),
            })
            .ToList();

        return new PaginaDto<BeneficiarioDto>(dtos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Beneficiario> Ordenar(IQueryable<Beneficiario> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            // El documento es texto: primero por largo, para que 9.000.000 quede antes que 10.000.000.
            "nroDoc" => consulta.Por(b => b.NroDoc.Trim().Length, descendente).LuegoPor(b => b.NroDoc, descendente),
            "nombre" => consulta.Por(b => b.Nombre, descendente),
            "tipo" => consulta.Por(b => b.TipoBeneficiario, descendente),
            "celular" => consulta.Por(b => b.TelefonoCelular, descendente),
            "correo" => consulta.Por(b => b.CorreoElectronico, descendente),
            _ => consulta.OrderBy(b => b.Nombre),
        })
        .ThenBy(b => b.Nombre).ThenBy(b => b.NroDoc).ThenBy(b => b.Id);

    /// <summary>Documentos y nombres de la página que tienen más de un beneficiario en toda la tabla.</summary>
    private async Task<(HashSet<string> Documentos, HashSet<string> Nombres)> RepetidosAsync(
        List<Beneficiario> elementos, CancellationToken ct)
    {
        var documentos = elementos.Select(b => b.NroDoc).Distinct().ToList();
        var nombres = elementos.Where(b => b.Nombre != null).Select(b => b.Nombre!).Distinct().ToList();

        var documentosRepetidos = await _db.Beneficiarios.AsNoTracking()
            .Where(b => documentos.Contains(b.NroDoc))
            .GroupBy(b => b.NroDoc)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToListAsync(ct);
        var nombresRepetidos = await _db.Beneficiarios.AsNoTracking()
            .Where(b => b.Nombre != null && nombres.Contains(b.Nombre))
            .GroupBy(b => b.Nombre!)
            .Where(g => g.Count() > 1)
            .Select(g => g.Key)
            .ToListAsync(ct);

        // La base compara sin distinguir mayúsculas ni espacios finales: aquí se hace igual.
        return (
            new HashSet<string>(documentosRepetidos.Select(d => d.Trim()), StringComparer.OrdinalIgnoreCase),
            new HashSet<string>(nombresRepetidos.Select(n => n.Trim()), StringComparer.OrdinalIgnoreCase));
    }

    public async Task<BeneficiarioDto?> ObtenerAsync(int idBeneficiario, CancellationToken ct)
    {
        var beneficiario = await _db.Beneficiarios.AsNoTracking()
            .FirstOrDefaultAsync(b => b.Id == idBeneficiario, ct);
        return beneficiario is null ? null : ADto(beneficiario);
    }

    public async Task<Resultado<BeneficiarioDto>> CrearAsync(BeneficiarioDatosDto datos, CancellationToken ct)
    {
        var nroDoc = datos.NroDoc.Trim();
        if (await _db.Beneficiarios.AnyAsync(b => b.NroDoc == nroDoc, ct))
        {
            return DocumentoRepetido(nroDoc);
        }

        var beneficiario = new Beneficiario();
        Copiar(datos, beneficiario);
        _db.Beneficiarios.Add(beneficiario);
        await _db.SaveChangesAsync(ct);

        return new Resultado<BeneficiarioDto>(ResultadoOperacion.Ok, ADto(beneficiario));
    }

    public async Task<Resultado<BeneficiarioDto>> ActualizarAsync(
        int idBeneficiario, BeneficiarioDatosDto datos, CancellationToken ct)
    {
        var beneficiario = await _db.Beneficiarios.FirstOrDefaultAsync(b => b.Id == idBeneficiario, ct);
        if (beneficiario is null)
        {
            return new Resultado<BeneficiarioDto>(ResultadoOperacion.NoEncontrado);
        }

        var nroDoc = datos.NroDoc.Trim();
        if (nroDoc != beneficiario.NroDoc)
        {
            if (await _db.Beneficiarios.AnyAsync(b => b.NroDoc == nroDoc && b.Id != idBeneficiario, ct))
            {
                return DocumentoRepetido(nroDoc);
            }

            // Las liquidaciones guardan el documento, no el Id: si ya tiene movimientos,
            // cambiarlo dejaría esas liquidaciones apuntando a un documento inexistente.
            if (await TieneMovimientosAsync(beneficiario.NroDoc, ct))
            {
                return new Resultado<BeneficiarioDto>(
                    ResultadoOperacion.TieneMovimientos,
                    Detalle: "No se puede cambiar el documento: el beneficiario tiene liquidaciones registradas con el documento actual.");
            }
        }

        Copiar(datos, beneficiario);
        await _db.SaveChangesAsync(ct);
        return new Resultado<BeneficiarioDto>(ResultadoOperacion.Ok, ADto(beneficiario));
    }

    public async Task<ResultadoOperacion> EliminarAsync(int idBeneficiario, CancellationToken ct)
    {
        var beneficiario = await _db.Beneficiarios.FirstOrDefaultAsync(b => b.Id == idBeneficiario, ct);
        if (beneficiario is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await TieneMovimientosAsync(beneficiario.NroDoc, ct))
        {
            return ResultadoOperacion.TieneMovimientos;
        }

        // Familiares no tiene clave foránea a Beneficiarios: se verifica a mano.
        if (await _db.Familiares.AnyAsync(f => f.IdBeneficiario == idBeneficiario || f.IdFamiliar == idBeneficiario, ct))
        {
            return ResultadoOperacion.TieneDependientes;
        }

        // CobranzasSuscripciones tampoco tiene clave foránea.
        if (await _db.CobranzasSuscripciones.AnyAsync(c => c.IdBeneficiario == idBeneficiario, ct))
        {
            return ResultadoOperacion.TieneCobranzas;
        }

        _db.Beneficiarios.Remove(beneficiario);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>
    /// Indica si el documento figura en liquidaciones. LiquidacionesDetalle no tiene clave
    /// foránea a Beneficiarios (guarda el documento), por eso se verifica a mano.
    /// </summary>
    private async Task<bool> TieneMovimientosAsync(string nroDoc, CancellationToken ct)
    {
        var parametro = new SqlParameter("@nroDoc", SqlDbType.VarChar, 10) { Value = nroDoc };

        var resultado = await _db.Database
            .SqlQueryRaw<int>(
                """
                SELECT CASE WHEN EXISTS (
                    SELECT 1 FROM dbo.LiquidacionesDetalle WHERE NroDoc = @nroDoc
                ) THEN 1 ELSE 0 END AS [Value]
                """,
                parametro)
            .SingleAsync(ct);

        return resultado == 1;
    }

    private static Resultado<BeneficiarioDto> DocumentoRepetido(string nroDoc) => new(
        ResultadoOperacion.YaExiste,
        Detalle: $"Ya existe un beneficiario con el documento {nroDoc}.");

    private static void Copiar(BeneficiarioDatosDto origen, Beneficiario destino)
    {
        destino.NroDoc = origen.NroDoc.Trim();
        destino.Nombre = Limpiar(origen.Nombre);
        destino.TipoDoc = Limpiar(origen.TipoDoc) ?? "DNI";
        destino.TipoBeneficiario = origen.TipoBeneficiario;
        destino.FechaNacimiento = origen.FechaNacimiento;
        destino.TelefonoFijo = Limpiar(origen.TelefonoFijo);
        destino.TelefonoCelular = Limpiar(origen.TelefonoCelular);
        destino.CorreoElectronico = Limpiar(origen.CorreoElectronico);
        destino.Modalidad = Limpiar(origen.Modalidad);
        destino.Titular = origen.Titular;
        destino.ObraSocial = origen.ObraSocial;
        destino.Sindicato = origen.Sindicato;
        destino.Panteon = origen.Panteon;
    }

    private static string? Limpiar(string? valor) =>
        string.IsNullOrWhiteSpace(valor) ? null : valor.Trim();

    private static BeneficiarioDto ADto(Beneficiario b) => new(
        b.Id,
        b.NroDoc,
        b.TipoDoc,
        b.Nombre,
        b.TipoBeneficiario,
        TiposBeneficiario.Descripcion(b.TipoBeneficiario),
        b.FechaNacimiento,
        b.TelefonoFijo,
        b.TelefonoCelular,
        b.CorreoElectronico,
        b.Modalidad,
        b.Titular,
        b.ObraSocial == true,
        b.Sindicato == true,
        b.Panteon == true);
}
