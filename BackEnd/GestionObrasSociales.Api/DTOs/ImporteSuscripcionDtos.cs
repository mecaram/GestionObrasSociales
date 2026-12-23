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
