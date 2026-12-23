using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Cobranza de una suscripción (listado y consulta).</summary>
public record CobranzaSuscripcionDto(
    int IdCobranzaSuscripcion,
    // Agrupa los períodos que se pagaron juntos.
    int? IdRecibo,
    DateOnly? FechaCobranza,
    int? IdBeneficiario,
    // null si el beneficiario no existe.
    string? Beneficiario,
    string? BeneficiarioNroDoc,
    int? IdImporteSuscripcion,
    // Suscripción y período son null si el importe de suscripción no existe.
    string? Suscripcion,
    // "Panteón" o "Sindicato".
    string? SuscripcionDescripcion,
    int? PeriodoAnio,
    int? PeriodoMes,
    decimal? Importe,
    int? IdCierre,
    DateTime? CierreFechaApertura,
    // Con el cierre cerrado la cobranza no se puede modificar ni dar de baja.
    bool CierreCerrado);

/// <summary>Alta: los períodos que un beneficiario paga juntos. El número de recibo y el cierre los asigna la API.</summary>
public class ReciboDatosDto
{
    public const int MaximoPeriodos = 60;

    [Required(ErrorMessage = "La fecha de cobranza es obligatoria.")]
    [Range(typeof(DateOnly), "2000-01-01", "2100-12-31", ErrorMessage = "La fecha de cobranza no es válida.")]
    public DateOnly? FechaCobranza { get; set; }

    [Required(ErrorMessage = "El beneficiario es obligatorio.")]
    public int? IdBeneficiario { get; set; }

    [Required(ErrorMessage = "Elegí al menos un período.")]
    [MinLength(1, ErrorMessage = "Elegí al menos un período.")]
    [MaxLength(MaximoPeriodos, ErrorMessage = "Un recibo no puede tener más de 60 períodos.")]
    public List<ReciboPeriodoDto> Periodos { get; set; } = [];
}

/// <summary>Suscripción y período que se paga en un recibo.</summary>
public class ReciboPeriodoDto
{
    [Required(ErrorMessage = "La suscripción y el período son obligatorios.")]
    public int? IdImporteSuscripcion { get; set; }

    [Required(ErrorMessage = "El importe es obligatorio.")]
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El importe debe ser mayor que cero.")]
    public decimal? Importe { get; set; }
}

/// <summary>Datos editables de una cobranza ya registrada. El recibo no cambia.</summary>
public class CobranzaSuscripcionDatosDto
{
    [Required(ErrorMessage = "La fecha de cobranza es obligatoria.")]
    [Range(typeof(DateOnly), "2000-01-01", "2100-12-31", ErrorMessage = "La fecha de cobranza no es válida.")]
    public DateOnly? FechaCobranza { get; set; }

    /// <summary>Tiene que existir en la tabla de beneficiarios.</summary>
    [Required(ErrorMessage = "El beneficiario es obligatorio.")]
    public int? IdBeneficiario { get; set; }

    /// <summary>Suscripción y período que se cobran. Tiene que existir en la tabla de importes de suscripciones.</summary>
    [Required(ErrorMessage = "La suscripción y el período son obligatorios.")]
    public int? IdImporteSuscripcion { get; set; }

    [Required(ErrorMessage = "El importe es obligatorio.")]
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El importe debe ser mayor que cero.")]
    public decimal? Importe { get; set; }
}
