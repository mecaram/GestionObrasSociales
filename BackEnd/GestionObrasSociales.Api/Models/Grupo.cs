namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Grupo de prácticas del nomenclador, con sus valores de honorarios y gastos.
/// Mapea la tabla existente dbo.Grupos. En la base, el sufijo D corresponde a
/// beneficiarios Directos y el sufijo M a No Directos.
/// </summary>
public class Grupo
{
    public int Id { get; set; }
    public string? Nombre { get; set; }
    public decimal? HonorariosDirecto { get; set; }
    public decimal? GastosDirecto { get; set; }
    public decimal? HonorariosNoDirecto { get; set; }
    public decimal? GastosNoDirecto { get; set; }
    public string? Tipo { get; set; }
}
