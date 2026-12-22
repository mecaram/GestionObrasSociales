using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>
/// Vínculo familiar tal como lo devuelve la API, con los datos de los dos beneficiarios.
/// Los nombres y documentos son null si el beneficiario no existe.
/// </summary>
public record FamiliarDto(
    int Id,
    int? IdBeneficiario,
    string? Beneficiario,
    string? BeneficiarioNroDoc,
    int IdFamiliar,
    string? Familiar,
    string? FamiliarNroDoc,
    DateOnly? FamiliarFechaNacimiento,
    string? Parentesco);

/// <summary>Datos editables de un vínculo familiar (alta y modificación).</summary>
public class FamiliarDatosDto
{
    [Required(ErrorMessage = "El beneficiario es obligatorio.")]
    public int? IdBeneficiario { get; set; }

    [Required(ErrorMessage = "El familiar es obligatorio.")]
    public int? IdFamiliar { get; set; }

    [StringLength(200, ErrorMessage = "El parentesco admite hasta 200 caracteres.")]
    public string? Parentesco { get; set; }
}
