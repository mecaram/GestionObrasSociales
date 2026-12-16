namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Práctica del nomenclador odontológico. Mapea la tabla existente dbo.NomencladorOdontologico.
/// Total = Arancel + Diferenciado; Fecha es la de la última modificación.
/// </summary>
public class PracticaOdontologica
{
    public int Id { get; set; }
    public string? Codigo { get; set; }
    public string? Nombre { get; set; }
    public decimal? Arancel { get; set; }
    public decimal? Diferenciado { get; set; }
    public decimal? Total { get; set; }
    public DateTime? Fecha { get; set; }
}
