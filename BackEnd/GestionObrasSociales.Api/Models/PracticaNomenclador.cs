namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Práctica del nomenclador médico. Mapea la tabla existente dbo.Nomenclador.
/// Honorarios y gastos son unidades (no pesos). El código no es clave y en la base
/// hay códigos repetidos; la clave es Id.
/// </summary>
public class PracticaNomenclador
{
    public int Id { get; set; }
    public string? Codigo { get; set; }
    public string? Nombre { get; set; }
    public int? IdGrupo { get; set; }
    public double? Honorarios { get; set; }
    public double? Gastos { get; set; }
    public string? TipoPractica { get; set; }

    public Grupo? Grupo { get; set; }
}
