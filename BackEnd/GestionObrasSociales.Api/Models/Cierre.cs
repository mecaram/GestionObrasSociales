namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Cierre (período de caja). Mapea la tabla existente dbo.Cierres.
/// El que tiene Activo en verdadero es el que se asigna a los movimientos nuevos.
/// </summary>
public class Cierre
{
    public int Id { get; set; }
    public DateTime? FechaApertura { get; set; }
    public DateTime? FechaCierre { get; set; }
    public bool? Cerrado { get; set; }
    public bool? Activo { get; set; }
}
