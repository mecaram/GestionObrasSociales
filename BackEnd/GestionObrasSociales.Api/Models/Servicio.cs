namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Servicio de un consultorio. Mapea la tabla existente dbo.Servicios.
/// Total = Importe × Cantidad (lo calcula la API) y Actualizacion es la fecha del último alta o modificación.
/// </summary>
public class Servicio
{
    public int Id { get; set; }
    public string? Nombre { get; set; }
    public int? IdConsultorio { get; set; }
    public decimal? Importe { get; set; }
    public int? Cantidad { get; set; }
    public decimal? Total { get; set; }
    public DateOnly? Actualizacion { get; set; }

    public Consultorio? Consultorio { get; set; }
}
