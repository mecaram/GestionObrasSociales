namespace GestionObrasSociales.Api.Models;

/// <summary>Empresa. Mapea la tabla existente dbo.Empresas. El CUIT se guarda con guiones ("30-54229332-9").</summary>
public class Empresa
{
    public int Id { get; set; }
    public string? Nombre { get; set; }
    public string? Cuit { get; set; }
    public string? Domicilio { get; set; }
    public string? Telefono { get; set; }
    public int? IdLocalidad { get; set; }

    public Localidad? Localidad { get; set; }
}
