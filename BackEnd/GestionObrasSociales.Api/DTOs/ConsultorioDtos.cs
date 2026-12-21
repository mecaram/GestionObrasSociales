using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Consultorio (listado y consulta).</summary>
public record ConsultorioDto(int IdConsultorio, string? Consultorio, string? Profesional, decimal? Importe);

/// <summary>Datos editables de un consultorio (alta y modificación).</summary>
public class ConsultorioDatosDto
{
    [Required(ErrorMessage = "El consultorio es obligatorio.")]
    [StringLength(50, ErrorMessage = "El consultorio admite hasta 50 caracteres.")]
    public string Consultorio { get; set; } = string.Empty;

    /// <summary>Opcional.</summary>
    [StringLength(50, ErrorMessage = "El profesional admite hasta 50 caracteres.")]
    public string? Profesional { get; set; }

    /// <summary>Opcional; si se envía, mayor que cero.</summary>
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El importe debe ser mayor que cero; si no tiene, dejalo vacío.")]
    public decimal? Importe { get; set; }
}
