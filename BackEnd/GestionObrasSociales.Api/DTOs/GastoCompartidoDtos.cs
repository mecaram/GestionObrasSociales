using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Gasto compartido (listado y consulta), con el consultorio, su profesional, el método de pago y el cierre.</summary>
public record GastoCompartidoDto(
    int IdGastoCompartido,
    DateOnly? FechaCobranza,
    int? PeriodoMes,
    int? PeriodoAnio,
    int? IdConsultorio,
    // null si no tiene consultorio o si no existe en la tabla de consultorios.
    string? Consultorio,
    string? Profesional,
    decimal? Importe,
    int? IdMetodoPago,
    // null si no tiene método de pago o si no existe en la tabla de métodos de pago.
    string? MetodoPago,
    int? IdCierre,
    DateTime? CierreFechaApertura,
    // Con el cierre cerrado el gasto no se puede modificar ni dar de baja.
    bool CierreCerrado);

/// <summary>Datos editables de un gasto compartido (alta y modificación). El cierre lo asigna la API.</summary>
public class GastoCompartidoDatosDto
{
    [Required(ErrorMessage = "La fecha de cobranza es obligatoria.")]
    public DateOnly? FechaCobranza { get; set; }

    [Required(ErrorMessage = "El mes es obligatorio.")]
    [Range(1, 12, ErrorMessage = "El mes debe estar entre 1 y 12.")]
    public int? PeriodoMes { get; set; }

    [Required(ErrorMessage = "El año es obligatorio.")]
    [Range(2000, 2100, ErrorMessage = "El año debe estar entre 2000 y 2100.")]
    public int? PeriodoAnio { get; set; }

    /// <summary>Tiene que existir en la tabla de consultorios.</summary>
    [Required(ErrorMessage = "El consultorio es obligatorio.")]
    public int? IdConsultorio { get; set; }

    [Required(ErrorMessage = "El importe es obligatorio.")]
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El importe debe ser mayor que cero.")]
    public decimal? Importe { get; set; }

    /// <summary>Tiene que existir en la tabla de métodos de pago.</summary>
    [Required(ErrorMessage = "El método de pago es obligatorio.")]
    public int? IdMetodoPago { get; set; }
}
