namespace GestionObrasSociales.Api.Models;

/// <summary>Consultorio con su profesional y su importe. Mapea la tabla existente dbo.Consultorios.</summary>
public class Consultorio
{
    public int Id { get; set; }
    public string? Nombre { get; set; }
    public string? Profesional { get; set; }
    public decimal? Importe { get; set; }
}
