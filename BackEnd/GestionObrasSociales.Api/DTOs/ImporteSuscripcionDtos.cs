using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Importe de suscripción (listado y consulta).</summary>
public record ImporteSuscripcionDto(
    int IdImporteSuscripcion,
    string? Suscripcion,
    // "Panteón" o "Sindicato".
    string? SuscripcionDescripcion,
    int? PeriodoAnio,
    int? PeriodoMes,
    decimal? Importe);

/// <summary>Alta de un mismo importe para todos los meses de un rango de períodos, ambos extremos incluidos.</summary>
public class ImporteSuscripcionRangoDto : IValidatableObject
{
    /// <summary>Tope para que un año mal escrito no genere cientos de registros.</summary>
    public const int MaximoPeriodos = 60;

    [Required(ErrorMessage = "La suscripción es obligatoria.")]
    [RegularExpression("^(Panteon|Sindicato)$", ErrorMessage = "La suscripción debe ser Panteon o Sindicato.")]
    public string Suscripcion { get; set; } = string.Empty;

    [Required(ErrorMessage = "El año desde es obligatorio.")]
    [Range(2000, 2100, ErrorMessage = "El año desde debe estar entre 2000 y 2100.")]
    public int? AnioDesde { get; set; }

    [Required(ErrorMessage = "El mes desde es obligatorio.")]
    [Range(1, 12, ErrorMessage = "El mes desde debe estar entre 1 y 12.")]
    public int? MesDesde { get; set; }

    [Required(ErrorMessage = "El año hasta es obligatorio.")]
    [Range(2000, 2100, ErrorMessage = "El año hasta debe estar entre 2000 y 2100.")]
    public int? AnioHasta { get; set; }

    [Required(ErrorMessage = "El mes hasta es obligatorio.")]
    [Range(1, 12, ErrorMessage = "El mes hasta debe estar entre 1 y 12.")]
    public int? MesHasta { get; set; }

    /// <summary>Importe de cada período (no se reparte entre los meses).</summary>
    [Required(ErrorMessage = "El importe es obligatorio.")]
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El importe debe ser mayor que cero.")]
    public decimal? Importe { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        var cantidad = (AnioHasta * 12 + MesHasta) - (AnioDesde * 12 + MesDesde) + 1;
        if (cantidad < 1)
        {
            yield return new ValidationResult("El período hasta no puede ser anterior al período desde.", [nameof(MesHasta)]);
        }
        else if (cantidad > MaximoPeriodos)
        {
            yield return new ValidationResult($"El rango no puede superar los {MaximoPeriodos} meses.", [nameof(MesHasta)]);
        }
    }
}

/// <summary>Datos editables de un importe de suscripción (alta y modificación).</summary>
public class ImporteSuscripcionDatosDto
{
    [Required(ErrorMessage = "La suscripción es obligatoria.")]
    [RegularExpression("^(Panteon|Sindicato)$", ErrorMessage = "La suscripción debe ser Panteon o Sindicato.")]
    public string Suscripcion { get; set; } = string.Empty;

    [Required(ErrorMessage = "El año es obligatorio.")]
    [Range(2000, 2100, ErrorMessage = "El año debe estar entre 2000 y 2100.")]
    public int? PeriodoAnio { get; set; }

    [Required(ErrorMessage = "El mes es obligatorio.")]
    [Range(1, 12, ErrorMessage = "El mes debe estar entre 1 y 12.")]
    public int? PeriodoMes { get; set; }

    [Required(ErrorMessage = "El importe es obligatorio.")]
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El importe debe ser mayor que cero.")]
    public decimal? Importe { get; set; }
}
