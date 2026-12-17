using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Método de pago (listado, consulta y listas desplegables).</summary>
public record MetodoPagoDto(int IdMetodoPago, string? Nombre);

/// <summary>Datos editables de un método de pago (alta y modificación).</summary>
public class MetodoPagoDatosDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(50, ErrorMessage = "El nombre admite hasta 50 caracteres.")]
    public string Nombre { get; set; } = string.Empty;
}
