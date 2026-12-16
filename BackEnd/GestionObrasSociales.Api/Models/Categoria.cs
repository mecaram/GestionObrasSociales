namespace GestionObrasSociales.Api.Models;

/// <summary>Categoría de médico (A, B, C…). Mapea la tabla existente dbo.Categorias.</summary>
public class Categoria
{
    public string Id { get; set; } = string.Empty;
    public decimal? Diferenciado { get; set; }
}
