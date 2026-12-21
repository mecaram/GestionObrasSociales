using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Empresa (listado y consulta), con el nombre de la localidad.</summary>
public record EmpresaDto(
    int IdEmpresa,
    string? Empresa,
    string? Cuit,
    string? Domicilio,
    string? Telefono,
    int? IdLocalidad,
    // null si no tiene localidad o si no existe en la tabla de localidades.
    string? Localidad);

/// <summary>Datos editables de una empresa (alta y modificación).</summary>
public class EmpresaDatosDto
{
    [Required(ErrorMessage = "El nombre de la empresa es obligatorio.")]
    [StringLength(50, ErrorMessage = "El nombre de la empresa admite hasta 50 caracteres.")]
    public string Empresa { get; set; } = string.Empty;

    /// <summary>Opcional; si se envía, tiene que ser un CUIT válido y no repetido. Acepta guiones, puntos y espacios.</summary>
    [StringLength(50)]
    public string? Cuit { get; set; }

    [StringLength(50, ErrorMessage = "El domicilio admite hasta 50 caracteres.")]
    public string? Domicilio { get; set; }

    [StringLength(50, ErrorMessage = "El teléfono admite hasta 50 caracteres.")]
    public string? Telefono { get; set; }

    /// <summary>Opcional; si se envía, tiene que existir en la tabla de localidades.</summary>
    public int? IdLocalidad { get; set; }
}
