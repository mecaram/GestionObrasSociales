namespace GestionObrasSociales.Api.Models;

/// <summary>Prestador al que se le liquida. Mapea la tabla existente dbo.Prestadores.</summary>
public class Prestador
{
    public int Id { get; set; }
    public string? Nombre { get; set; }
    public string? Cuit { get; set; }
}
