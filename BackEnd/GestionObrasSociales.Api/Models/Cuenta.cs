namespace GestionObrasSociales.Api.Models;

/// <summary>Cuenta y el grupo al que pertenece (texto libre). Mapea la tabla existente dbo.Cuentas.</summary>
public class Cuenta
{
    public int Id { get; set; }
    public string? Nombre { get; set; }
    public string? Grupo { get; set; }
}
