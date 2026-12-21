using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Localidad (listado, consulta y listas desplegables).</summary>
public record LocalidadDto(int IdLocalidad, string? Nombre);

/// <summary>Datos editables de una localidad (alta y modificación).</summary>
public class LocalidadDatosDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(50, ErrorMessage = "El nombre admite hasta 50 caracteres.")]
    public string Nombre { get; set; } = string.Empty;
}
