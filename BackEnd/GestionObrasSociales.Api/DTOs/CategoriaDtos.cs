using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Categoría con su valor diferenciado y la cantidad de médicos que la tienen.</summary>
public record CategoriaDto(string IdCategoria, decimal? Diferenciado, int CantidadMedicos);

/// <summary>Datos editables de una categoría.</summary>
public class CategoriaDatosDto
{
    [Range(typeof(decimal), "0", "922337203685477", ErrorMessage = "El valor diferenciado no puede ser negativo.")]
    public decimal? Diferenciado { get; set; }
}

/// <summary>Alta: además de los datos, la letra que identifica a la categoría.</summary>
public class CategoriaCrearDto : CategoriaDatosDto
{
    [Required(ErrorMessage = "La letra de la categoría es obligatoria.")]
    [RegularExpression("^[A-Za-z]$", ErrorMessage = "La categoría debe ser una sola letra.")]
    public string IdCategoria { get; set; } = string.Empty;
}
