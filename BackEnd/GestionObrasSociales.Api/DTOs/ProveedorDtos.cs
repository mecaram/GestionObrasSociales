using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Proveedor (listado, consulta y listas desplegables).</summary>
public record ProveedorDto(int IdProveedor, string? Nombre);

/// <summary>Datos editables de un proveedor (alta y modificación).</summary>
public class ProveedorDatosDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(50, ErrorMessage = "El nombre admite hasta 50 caracteres.")]
    public string Nombre { get; set; } = string.Empty;
}
