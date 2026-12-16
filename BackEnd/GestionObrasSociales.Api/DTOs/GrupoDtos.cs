using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Grupo tal como lo devuelve la API.</summary>
public record GrupoDto(
    int IdGrupo,
    string? Nombre,
    string? Tipo,
    decimal? HonorariosDirecto,
    decimal? GastosDirecto,
    decimal? HonorariosNoDirecto,
    decimal? GastosNoDirecto);

/// <summary>Datos editables de un grupo (alta y modificación).</summary>
public class GrupoDatosDto
{
    private const string ImportePositivo = "Los importes no pueden ser negativos.";

    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(80, ErrorMessage = "El nombre admite hasta 80 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [Required(ErrorMessage = "El tipo es obligatorio.")]
    [StringLength(50, ErrorMessage = "El tipo admite hasta 50 caracteres.")]
    public string Tipo { get; set; } = string.Empty;

    [Range(typeof(decimal), "0", "922337203685477", ErrorMessage = ImportePositivo)]
    public decimal? HonorariosDirecto { get; set; }

    [Range(typeof(decimal), "0", "922337203685477", ErrorMessage = ImportePositivo)]
    public decimal? GastosDirecto { get; set; }

    [Range(typeof(decimal), "0", "922337203685477", ErrorMessage = ImportePositivo)]
    public decimal? HonorariosNoDirecto { get; set; }

    [Range(typeof(decimal), "0", "922337203685477", ErrorMessage = ImportePositivo)]
    public decimal? GastosNoDirecto { get; set; }
}

/// <summary>Opción para listas desplegables.</summary>
public record GrupoResumenDto(int IdGrupo, string? Nombre);
