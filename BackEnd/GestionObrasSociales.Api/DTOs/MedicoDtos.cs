using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Médico tal como lo devuelve la API. Las matrículas sin dato llegan como null.</summary>
public record MedicoDto(
    int IdMedico,
    string? Nombre,
    string? IdCategoria,
    int? MatriculaProvincial,
    int? MatriculaNacional,
    int? IdEspecialidad,
    string? Especialidad);

/// <summary>Datos editables de un médico (alta y modificación).</summary>
public class MedicoDatosDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(80, ErrorMessage = "El nombre admite hasta 80 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [Required(ErrorMessage = "La categoría es obligatoria.")]
    [RegularExpression("^[A-Za-z]$", ErrorMessage = "La categoría debe ser una letra.")]
    public string IdCategoria { get; set; } = string.Empty;

    [Required(ErrorMessage = "La especialidad es obligatoria.")]
    public int? IdEspecialidad { get; set; }

    [Range(1, 99_999_999, ErrorMessage = "La matrícula provincial debe ser un número positivo.")]
    public int? MatriculaProvincial { get; set; }

    [Range(1, 99_999_999, ErrorMessage = "La matrícula nacional debe ser un número positivo.")]
    public int? MatriculaNacional { get; set; }
}
