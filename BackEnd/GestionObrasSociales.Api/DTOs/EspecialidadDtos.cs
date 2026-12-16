using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Opción para listas desplegables.</summary>
public record EspecialidadDto(int IdEspecialidad, string? Nombre);

/// <summary>Especialidad con la cantidad de médicos que la tienen asignada (listado y consulta).</summary>
public record EspecialidadResumenDto(int IdEspecialidad, string? Nombre, int CantidadMedicos);

/// <summary>Datos editables de una especialidad (alta y modificación).</summary>
public class EspecialidadDatosDto
{
    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(80, ErrorMessage = "El nombre admite hasta 80 caracteres.")]
    public string Nombre { get; set; } = string.Empty;
}
