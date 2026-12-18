using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Práctica del nomenclador médico. "CodigoRepetido" / "NombreRepetido" indican que otra práctica tiene el mismo código / el mismo nombre.</summary>
public record PracticaNomencladorDto(
    int IdPractica,
    string? Codigo,
    string? Nombre,
    int? IdGrupo,
    string? Grupo,
    double? Honorarios,
    double? Gastos,
    string? TipoPractica,
    bool CodigoRepetido,
    bool NombreRepetido);

/// <summary>Datos editables de una práctica del nomenclador médico.</summary>
public class PracticaNomencladorDatosDto
{
    [Required(ErrorMessage = "El código es obligatorio.")]
    [RegularExpression(@"^\d{1,10}$", ErrorMessage = "El código debe tener hasta 10 dígitos.")]
    public string Codigo { get; set; } = string.Empty;

    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(255, ErrorMessage = "El nombre admite hasta 255 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [Required(ErrorMessage = "El tipo de práctica es obligatorio.")]
    public string TipoPractica { get; set; } = string.Empty;

    [Required(ErrorMessage = "El grupo es obligatorio.")]
    public int? IdGrupo { get; set; }

    [Range(0, 999_999_999, ErrorMessage = "Los honorarios no pueden ser negativos.")]
    public double? Honorarios { get; set; }

    [Range(0, 999_999_999, ErrorMessage = "Los gastos no pueden ser negativos.")]
    public double? Gastos { get; set; }
}
