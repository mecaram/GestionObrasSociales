using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Servicio (listado y consulta), con el consultorio y su profesional.</summary>
public record ServicioDto(
    int IdServicio,
    string? Servicio,
    int? IdConsultorio,
    // null si no tiene consultorio o si no existe en la tabla de consultorios.
    string? Consultorio,
    string? Profesional,
    decimal? Importe,
    int? Cantidad,
    decimal? Total,
    DateOnly? Actualizacion);

/// <summary>Datos editables de un servicio (alta y modificación). Total y fecha de actualización los completa la API.</summary>
public class ServicioDatosDto
{
    [Required(ErrorMessage = "El servicio es obligatorio.")]
    [StringLength(50, ErrorMessage = "El servicio admite hasta 50 caracteres.")]
    public string Servicio { get; set; } = string.Empty;

    /// <summary>Tiene que existir en la tabla de consultorios.</summary>
    [Required(ErrorMessage = "El consultorio es obligatorio.")]
    public int? IdConsultorio { get; set; }

    [Required(ErrorMessage = "El importe es obligatorio.")]
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El importe debe ser mayor que cero.")]
    public decimal? Importe { get; set; }

    [Required(ErrorMessage = "La cantidad es obligatoria.")]
    [Range(1, 9999, ErrorMessage = "La cantidad debe estar entre 1 y 9999.")]
    public int? Cantidad { get; set; }
}
