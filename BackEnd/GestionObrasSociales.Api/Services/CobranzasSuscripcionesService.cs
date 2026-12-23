using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class CobranzasSuscripcionesService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;
    private readonly CierresService _cierres;

    public CobranzasSuscripcionesService(AppDbContext db, CierresService cierres)
    {
        _db = db;
        _cierres = cierres;
    }

    /// <summary>
    /// Listado paginado. La búsqueda es por documento (si son dígitos) o
    /// por nombre del beneficiario (cada palabra, en cualquier orden); filtra por suscripción, por año del
    /// período y por recibo. Ordena por "recibo", "fecha", "beneficiario", "suscripcion", "periodo" o "importe"; si no se
    /// indica (o no es ninguno de esos), de la cobranza más reciente a la más vieja.
    /// </summary>
    public async Task<PaginaDto<CobranzaSuscripcionDto>> ListarAsync(
        string? busqueda, string? suscripcion, int? anio, int? recibo, string? orden, bool descendente,
        int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.CobranzasSuscripciones.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            if (busqueda.All(char.IsDigit))
            {
                consulta = consulta.Where(c => c.Beneficiario != null && c.Beneficiario.NroDoc.StartsWith(busqueda));
            }
            else
            {
                foreach (var palabra in busqueda.Split(' ', StringSplitOptions.RemoveEmptyEntries))
                {
                    consulta = consulta.Where(c =>
                        c.Beneficiario != null && c.Beneficiario.Nombre != null && c.Beneficiario.Nombre.Contains(palabra));
                }
            }
        }

        suscripcion = suscripcion?.Trim();
        if (!string.IsNullOrEmpty(suscripcion))
        {
            consulta = consulta.Where(c => c.ImporteSuscripcion != null && c.ImporteSuscripcion.Suscripcion == suscripcion);
        }

        if (anio is not null)
        {
            consulta = consulta.Where(c => c.ImporteSuscripcion != null && c.ImporteSuscripcion.PeriodoAnio == anio);
        }

        if (recibo is not null)
        {
            consulta = consulta.Where(c => c.IdRecibo == recibo);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await Ordenar(Incluir(consulta), orden, descendente)
            .Skip((pagina - 1) * tamanioPagina)
            .Take(tamanioPagina)
            .ToListAsync(ct);

        return new PaginaDto<CobranzaSuscripcionDto>(elementos.Select(ADto).ToList(), total, pagina, tamanioPagina);
    }

    /// <summary>
    /// A igual valor, de la cobranza más reciente a la más vieja y, dentro de un recibo, por período. El Id al final fija
    /// el orden entre páginas.
    /// </summary>
    private static IQueryable<CobranzaSuscripcion> Ordenar(IQueryable<CobranzaSuscripcion> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "recibo" => consulta.Por(c => c.IdRecibo, descendente),
            "fecha" => consulta.Por(c => c.FechaCobranza, descendente),
            "beneficiario" => consulta.Por(c => c.Beneficiario!.Nombre, descendente),
            "suscripcion" => consulta.Por(c => c.ImporteSuscripcion!.Suscripcion, descendente),
            "periodo" => consulta.Por(c => c.ImporteSuscripcion!.PeriodoAnio * 12 + c.ImporteSuscripcion.PeriodoMes, descendente),
            "importe" => consulta.Por(c => c.Importe, descendente),
            _ => consulta.OrderByDescending(c => c.FechaCobranza),
        })
        .ThenByDescending(c => c.FechaCobranza).ThenByDescending(c => c.IdRecibo)
        .ThenBy(c => c.ImporteSuscripcion!.PeriodoAnio).ThenBy(c => c.ImporteSuscripcion!.PeriodoMes)
        .ThenBy(c => c.Id);

    /// <summary>Importes de suscripciones que el beneficiario todavía no pagó, del período más viejo al más reciente.</summary>
    public async Task<IReadOnlyList<ImporteSuscripcionDto>> ListarPendientesAsync(int idBeneficiario, CancellationToken ct) =>
        (await _db.ImportesSuscripciones.AsNoTracking()
            .Where(i => !_db.CobranzasSuscripciones.Any(c => c.IdBeneficiario == idBeneficiario && c.IdImporteSuscripcion == i.Id))
            .OrderBy(i => i.PeriodoAnio).ThenBy(i => i.PeriodoMes).ThenBy(i => i.Suscripcion)
            .ToListAsync(ct))
        .Select(ImportesSuscripcionesService.ADto)
        .ToList();

    public async Task<CobranzaSuscripcionDto?> ObtenerAsync(int idCobranza, CancellationToken ct)
    {
        var cobranza = await Incluir(_db.CobranzasSuscripciones.AsNoTracking()).FirstOrDefaultAsync(c => c.Id == idCobranza, ct);
        return cobranza is null ? null : ADto(cobranza);
    }

    /// <summary>
    /// Registra juntos los períodos que paga un beneficiario: una cobranza por período, todas con el mismo número de
    /// recibo y el cierre activo. Se guardan todas o ninguna.
    /// </summary>
    public async Task<Resultado<IReadOnlyList<CobranzaSuscripcionDto>>> CrearAsync(ReciboDatosDto datos, CancellationToken ct)
    {
        static Resultado<IReadOnlyList<CobranzaSuscripcionDto>> Rechazar(ResultadoOperacion estado, string? detalle) =>
            new(estado, Detalle: detalle);

        var beneficiario = await _db.Beneficiarios.AsNoTracking().FirstOrDefaultAsync(b => b.Id == datos.IdBeneficiario, ct);
        if (beneficiario is null)
        {
            return Rechazar(ResultadoOperacion.DatosInvalidos, "El beneficiario elegido no existe.");
        }

        var ids = datos.Periodos.Select(p => p.IdImporteSuscripcion!.Value).ToList();
        if (ids.Distinct().Count() != ids.Count)
        {
            return Rechazar(ResultadoOperacion.DatosInvalidos, "Hay un período repetido en el recibo.");
        }

        var importes = await _db.ImportesSuscripciones.AsNoTracking().Where(i => ids.Contains(i.Id)).ToListAsync(ct);
        if (importes.Count != ids.Count)
        {
            return Rechazar(ResultadoOperacion.DatosInvalidos, "Alguno de los importes de suscripción elegidos no existe.");
        }

        var cierre = await _cierres.ObtenerActivoAsync(ct);
        if (cierre.Estado != ResultadoOperacion.Ok)
        {
            return Rechazar(cierre.Estado, $"No se puede guardar la cobranza. {cierre.Detalle}");
        }

        // La tabla queda bloqueada hasta confirmar: dos altas simultáneas no pueden tomar el mismo número de recibo ni
        // cobrar dos veces el mismo período.
        await using var transaccion = await _db.Database.BeginTransactionAsync(ct);
        var ultimoRecibo = (await _db.Database
            .SqlQuery<int>($"SELECT ISNULL(MAX(IdRecibo), 0) AS Value FROM dbo.CobranzasSuscripciones WITH (TABLOCKX, HOLDLOCK)")
            .ToListAsync(ct))[0];

        var cobrados = await _db.CobranzasSuscripciones
            .Where(c => c.IdBeneficiario == beneficiario.Id && ids.Contains(c.IdImporteSuscripcion!.Value))
            .Select(c => c.IdImporteSuscripcion!.Value)
            .ToListAsync(ct);
        if (cobrados.Count > 0)
        {
            var periodos = string.Join(", ", importes
                .Where(i => cobrados.Contains(i.Id))
                .OrderBy(i => i.PeriodoAnio).ThenBy(i => i.PeriodoMes).ThenBy(i => i.Suscripcion)
                .Select(Describir));
            return Rechazar(
                ResultadoOperacion.YaExiste,
                $"No se guardó el recibo: {beneficiario.Nombre ?? beneficiario.NroDoc} ya tiene cobrado {periodos}.");
        }

        var idRecibo = ultimoRecibo + 1;
        var importePorId = datos.Periodos.ToDictionary(p => p.IdImporteSuscripcion!.Value, p => Math.Round(p.Importe!.Value, 2));
        _db.CobranzasSuscripciones.AddRange(importes
            .OrderBy(i => i.PeriodoAnio).ThenBy(i => i.PeriodoMes).ThenBy(i => i.Suscripcion)
            .Select(i => new CobranzaSuscripcion
            {
                IdRecibo = idRecibo,
                FechaCobranza = datos.FechaCobranza!.Value.ToDateTime(TimeOnly.MinValue),
                IdBeneficiario = beneficiario.Id,
                IdImporteSuscripcion = i.Id,
                Importe = importePorId[i.Id],
                IdCierre = cierre.Valor!.IdCierre,
            }));
        await _db.SaveChangesAsync(ct);
        await transaccion.CommitAsync(ct);

        var creadas = await Incluir(_db.CobranzasSuscripciones.AsNoTracking())
            .Where(c => c.IdRecibo == idRecibo)
            .OrderBy(c => c.Id)
            .ToListAsync(ct);
        return new Resultado<IReadOnlyList<CobranzaSuscripcionDto>>(ResultadoOperacion.Ok, creadas.Select(ADto).ToList());
    }

    /// <summary>
    /// Modifica una cobranza. Si su recibo tiene otros períodos, la fecha nueva se aplica a todo el recibo y el
    /// beneficiario no se puede cambiar: un recibo es de una sola persona y una sola fecha.
    /// </summary>
    public async Task<Resultado<CobranzaSuscripcionDto>> ActualizarAsync(
        int idCobranza, CobranzaSuscripcionDatosDto datos, CancellationToken ct)
    {
        var cobranza = await _db.CobranzasSuscripciones.FirstOrDefaultAsync(c => c.Id == idCobranza, ct);
        if (cobranza is null)
        {
            return new Resultado<CobranzaSuscripcionDto>(ResultadoOperacion.NoEncontrado);
        }

        if (await CierreCerradoAsync(cobranza, ct))
        {
            return new Resultado<CobranzaSuscripcionDto>(
                ResultadoOperacion.CierreCerrado,
                Detalle: $"La cobranza pertenece al cierre N.º {cobranza.IdCierre}, que está cerrado. No se puede modificar.");
        }

        var otras = cobranza.IdRecibo is null
            ? []
            : await _db.CobranzasSuscripciones.Where(c => c.IdRecibo == cobranza.IdRecibo && c.Id != idCobranza).ToListAsync(ct);
        if (otras.Count > 0 && datos.IdBeneficiario != cobranza.IdBeneficiario)
        {
            return new Resultado<CobranzaSuscripcionDto>(
                ResultadoOperacion.DatosInvalidos,
                Detalle: $"El recibo N.º {cobranza.IdRecibo} tiene otros períodos: no se puede cambiar el beneficiario de uno solo.");
        }

        var error = await CompletarAsync(cobranza, datos, idCobranza, ct);
        if (error is not null)
        {
            return error;
        }

        foreach (var otra in otras)
        {
            otra.FechaCobranza = cobranza.FechaCobranza;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<CobranzaSuscripcionDto>(ResultadoOperacion.Ok, await ObtenerAsync(idCobranza, ct));
    }

    /// <summary>La baja se rechaza si el cierre de la cobranza está cerrado.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idCobranza, CancellationToken ct)
    {
        var cobranza = await _db.CobranzasSuscripciones.FirstOrDefaultAsync(c => c.Id == idCobranza, ct);
        if (cobranza is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        if (await CierreCerradoAsync(cobranza, ct))
        {
            return ResultadoOperacion.CierreCerrado;
        }

        _db.CobranzasSuscripciones.Remove(cobranza);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    private Task<bool> CierreCerradoAsync(CobranzaSuscripcion cobranza, CancellationToken ct) =>
        _db.Cierres.AnyAsync(c => c.Id == cobranza.IdCierre && c.Cerrado == true, ct);

    /// <summary>
    /// Valida y copia los datos: beneficiario e importe de suscripción tienen que existir (no hay claves foráneas en
    /// la base, por eso se verifica a mano) y no se cobra dos veces la misma suscripción y período al mismo
    /// beneficiario. Si la cobranza no tiene cierre le asigna el activo; al modificar conserva el suyo.
    /// </summary>
    private async Task<Resultado<CobranzaSuscripcionDto>?> CompletarAsync(
        CobranzaSuscripcion cobranza, CobranzaSuscripcionDatosDto datos, int idActual, CancellationToken ct)
    {
        var beneficiario = await _db.Beneficiarios.AsNoTracking().FirstOrDefaultAsync(b => b.Id == datos.IdBeneficiario, ct);
        if (beneficiario is null)
        {
            return new Resultado<CobranzaSuscripcionDto>(ResultadoOperacion.DatosInvalidos, Detalle: "El beneficiario elegido no existe.");
        }

        var importe = await _db.ImportesSuscripciones.AsNoTracking().FirstOrDefaultAsync(i => i.Id == datos.IdImporteSuscripcion, ct);
        if (importe is null)
        {
            return new Resultado<CobranzaSuscripcionDto>(
                ResultadoOperacion.DatosInvalidos, Detalle: "El importe de suscripción elegido no existe.");
        }

        if (await _db.CobranzasSuscripciones.AnyAsync(c =>
                c.IdBeneficiario == beneficiario.Id && c.IdImporteSuscripcion == importe.Id && c.Id != idActual, ct))
        {
            return new Resultado<CobranzaSuscripcionDto>(
                ResultadoOperacion.YaExiste,
                Detalle: $"{beneficiario.Nombre ?? beneficiario.NroDoc} ya tiene cobrado {Describir(importe)}.");
        }

        if (cobranza.IdCierre is null)
        {
            var cierre = await _cierres.ObtenerActivoAsync(ct);
            if (cierre.Estado != ResultadoOperacion.Ok)
            {
                return new Resultado<CobranzaSuscripcionDto>(cierre.Estado, Detalle: $"No se puede guardar la cobranza. {cierre.Detalle}");
            }

            cobranza.IdCierre = cierre.Valor!.IdCierre;
        }

        cobranza.FechaCobranza = datos.FechaCobranza!.Value.ToDateTime(TimeOnly.MinValue);
        cobranza.IdBeneficiario = beneficiario.Id;
        cobranza.IdImporteSuscripcion = importe.Id;
        cobranza.Importe = Math.Round(datos.Importe!.Value, 2);
        return null;
    }

    /// <summary>"Sindicato de Enero/2027".</summary>
    private static string Describir(ImporteSuscripcion i) =>
        $"{Suscripciones.Descripcion(i.Suscripcion)} de {Meses.Nombre(i.PeriodoMes ?? 0)}/{i.PeriodoAnio}";

    private static IQueryable<CobranzaSuscripcion> Incluir(IQueryable<CobranzaSuscripcion> consulta) =>
        consulta.Include(c => c.Beneficiario).Include(c => c.ImporteSuscripcion).Include(c => c.Cierre);

    private static CobranzaSuscripcionDto ADto(CobranzaSuscripcion c) => new(
        c.Id,
        c.IdRecibo,
        c.FechaCobranza is null ? null : DateOnly.FromDateTime(c.FechaCobranza.Value),
        c.IdBeneficiario,
        c.Beneficiario?.Nombre,
        c.Beneficiario?.NroDoc,
        c.IdImporteSuscripcion,
        c.ImporteSuscripcion?.Suscripcion,
        Suscripciones.Descripcion(c.ImporteSuscripcion?.Suscripcion),
        c.ImporteSuscripcion?.PeriodoAnio,
        c.ImporteSuscripcion?.PeriodoMes,
        c.Importe,
        c.IdCierre,
        c.Cierre?.FechaApertura,
        c.Cierre?.Cerrado == true);
}
