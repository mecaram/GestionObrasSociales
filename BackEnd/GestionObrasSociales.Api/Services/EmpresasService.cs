using GestionObrasSociales.Api.Data;
using GestionObrasSociales.Api.DTOs;
using GestionObrasSociales.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace GestionObrasSociales.Api.Services;

public class EmpresasService
{
    public const int TamanioPaginaMaximo = 100;

    private readonly AppDbContext _db;

    public EmpresasService(AppDbContext db)
    {
        _db = db;
    }

    /// <summary>
    /// Listado paginado, ordenado por nombre. "busqueda" filtra por CUIT si son dígitos o guiones; si no,
    /// por nombre o domicilio. idLocalidad filtra por localidad.
    /// </summary>
    public async Task<PaginaDto<EmpresaDto>> ListarAsync(
        string? busqueda, int? idLocalidad, string? orden, bool descendente, int pagina, int tamanioPagina, CancellationToken ct)
    {
        pagina = Math.Max(1, pagina);
        tamanioPagina = Math.Clamp(tamanioPagina, 1, TamanioPaginaMaximo);

        var consulta = _db.Empresas.AsNoTracking();

        busqueda = busqueda?.Trim();
        if (!string.IsNullOrEmpty(busqueda))
        {
            if (busqueda.All(c => char.IsAsciiDigit(c) || c == '-'))
            {
                // El CUIT se guarda con guiones: se compara sin ellos.
                var digitos = busqueda.Replace("-", string.Empty);
                consulta = consulta.Where(e => e.Cuit != null && e.Cuit.Replace("-", string.Empty).Contains(digitos));
            }
            else
            {
                consulta = consulta.Where(e =>
                    (e.Nombre != null && e.Nombre.Contains(busqueda)) ||
                    (e.Domicilio != null && e.Domicilio.Contains(busqueda)));
            }
        }

        if (idLocalidad is not null)
        {
            consulta = consulta.Where(e => e.IdLocalidad == idLocalidad);
        }

        var total = await consulta.CountAsync(ct);
        var elementos = await ADto(Ordenar(consulta, orden, descendente)
                .Skip((pagina - 1) * tamanioPagina)
                .Take(tamanioPagina))
            .ToListAsync(ct);

        return new PaginaDto<EmpresaDto>(elementos, total, pagina, tamanioPagina);
    }

    /// <summary>
    /// Ordena por la columna indicada; si no se indica o es desconocida, por "nombre".
    /// El Id al final fija el orden entre páginas.
    /// </summary>
    private static IQueryable<Empresa> Ordenar(IQueryable<Empresa> consulta, string? orden, bool descendente) =>
        (orden switch
        {
            "nombre" => consulta.Por(e => e.Nombre, descendente),
            "cuit" => consulta.Por(e => e.Cuit, descendente),
            "domicilio" => consulta.Por(e => e.Domicilio, descendente),
            "localidad" => consulta.Por(e => e.Localidad!.Nombre, descendente),
            "telefono" => consulta.Por(e => e.Telefono, descendente),
            _ => consulta.OrderBy(e => e.Nombre),
        })
        .ThenBy(e => e.Nombre).ThenBy(e => e.Id);

    public async Task<EmpresaDto?> ObtenerAsync(int idEmpresa, CancellationToken ct) =>
        await ADto(_db.Empresas.AsNoTracking().Where(e => e.Id == idEmpresa)).FirstOrDefaultAsync(ct);

    public async Task<Resultado<EmpresaDto>> CrearAsync(EmpresaDatosDto datos, CancellationToken ct)
    {
        var empresa = new Empresa();
        var error = await CompletarAsync(empresa, datos, idActual: null, ct);
        if (error is not null)
        {
            return error;
        }

        _db.Empresas.Add(empresa);
        await _db.SaveChangesAsync(ct);

        return new Resultado<EmpresaDto>(ResultadoOperacion.Ok, await ObtenerAsync(empresa.Id, ct));
    }

    public async Task<Resultado<EmpresaDto>> ActualizarAsync(int idEmpresa, EmpresaDatosDto datos, CancellationToken ct)
    {
        var empresa = await _db.Empresas.FirstOrDefaultAsync(e => e.Id == idEmpresa, ct);
        if (empresa is null)
        {
            return new Resultado<EmpresaDto>(ResultadoOperacion.NoEncontrado);
        }

        var error = await CompletarAsync(empresa, datos, idEmpresa, ct);
        if (error is not null)
        {
            return error;
        }

        await _db.SaveChangesAsync(ct);

        return new Resultado<EmpresaDto>(ResultadoOperacion.Ok, await ObtenerAsync(empresa.Id, ct));
    }

    /// <summary>Por ahora ninguna otra tabla usa las empresas, así que la baja no tiene restricciones.</summary>
    public async Task<ResultadoOperacion> EliminarAsync(int idEmpresa, CancellationToken ct)
    {
        var empresa = await _db.Empresas.FirstOrDefaultAsync(e => e.Id == idEmpresa, ct);
        if (empresa is null)
        {
            return ResultadoOperacion.NoEncontrado;
        }

        _db.Empresas.Remove(empresa);
        await _db.SaveChangesAsync(ct);
        return ResultadoOperacion.Ok;
    }

    /// <summary>
    /// Valida y copia los datos: el CUIT, si se carga, tiene que ser válido y no repetido; la localidad, si se
    /// envía, tiene que existir (Empresas no tiene clave foránea a Localidades). Los textos vacíos se guardan como NULL.
    /// </summary>
    private async Task<Resultado<EmpresaDto>?> CompletarAsync(Empresa empresa, EmpresaDatosDto datos, int? idActual, CancellationToken ct)
    {
        string? cuit = null;
        if (!string.IsNullOrWhiteSpace(datos.Cuit))
        {
            cuit = Cuit.Normalizar(datos.Cuit);
            if (cuit is null)
            {
                return new Resultado<EmpresaDto>(
                    ResultadoOperacion.DatosInvalidos,
                    Detalle: "El CUIT no es válido: deben ser 11 dígitos y el último tiene que coincidir con el dígito verificador.");
            }

            if (await _db.Empresas.AnyAsync(e => e.Cuit == cuit && e.Id != idActual, ct))
            {
                return new Resultado<EmpresaDto>(ResultadoOperacion.YaExiste, Detalle: $"Ya existe una empresa con el CUIT {cuit}.");
            }
        }

        if (datos.IdLocalidad is not null && !await _db.Localidades.AnyAsync(l => l.Id == datos.IdLocalidad, ct))
        {
            return new Resultado<EmpresaDto>(ResultadoOperacion.DatosInvalidos, Detalle: "La localidad elegida no existe.");
        }

        empresa.Nombre = datos.Empresa.Trim();
        empresa.Cuit = cuit;
        empresa.Domicilio = Vacio(datos.Domicilio);
        empresa.Telefono = Vacio(datos.Telefono);
        empresa.IdLocalidad = datos.IdLocalidad;
        return null;
    }

    private static string? Vacio(string? texto)
    {
        var recortado = texto?.Trim();
        return string.IsNullOrEmpty(recortado) ? null : recortado;
    }

    private static IQueryable<EmpresaDto> ADto(IQueryable<Empresa> consulta) =>
        consulta.Select(e => new EmpresaDto(
            e.Id,
            e.Nombre,
            e.Cuit,
            e.Domicilio,
            e.Telefono,
            e.IdLocalidad,
            e.Localidad != null ? e.Localidad.Nombre : null));
}
