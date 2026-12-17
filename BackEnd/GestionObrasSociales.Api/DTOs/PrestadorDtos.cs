using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Opción para listas desplegables.</summary>
public record PrestadorDto(int IdPrestador, string? Nombre, string? Cuit);

/// <summary>Prestador con la cantidad de liquidaciones que tiene (listado y consulta).</summary>
public record PrestadorResumenDto(int IdPrestador, string? Nombre, string? Cuit, int CantidadLiquidaciones);

/// <summary>Datos editables de un prestador (alta y modificación).</summary>
public class PrestadorDatosDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(80, ErrorMessage = "El nombre admite hasta 80 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    /// <summary>Con o sin guiones; se guarda como "30-54229332-9".</summary>
    [Required(ErrorMessage = "El CUIT es obligatorio.")]
    [StringLength(20, ErrorMessage = "El CUIT admite hasta 20 caracteres.")]
    public string Cuit { get; set; } = string.Empty;
}
