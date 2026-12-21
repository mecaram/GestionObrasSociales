using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Cuenta (listado y consulta).</summary>
public record CuentaDto(int IdCuenta, string? Cuenta, string? Grupo);

/// <summary>Datos editables de una cuenta (alta y modificación).</summary>
public class CuentaDatosDto
{
    [Required(ErrorMessage = "La cuenta es obligatoria.")]
    [StringLength(50, ErrorMessage = "La cuenta admite hasta 50 caracteres.")]
    public string Cuenta { get; set; } = string.Empty;

    /// <summary>Opcional.</summary>
    [StringLength(50, ErrorMessage = "El grupo admite hasta 50 caracteres.")]
    public string? Grupo { get; set; }
}
