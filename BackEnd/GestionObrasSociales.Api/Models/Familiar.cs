namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Vínculo familiar entre dos beneficiarios. Mapea la tabla existente dbo.Familiares:
/// IdBeneficiario es el beneficiario del que depende e IdFamiliar el beneficiario que es su familiar
/// (los dos apuntan a Beneficiarios.Id, sin clave foránea en la base: la API lo valida).
/// </summary>
public class Familiar
{
    public int Id { get; set; }
    public int? IdBeneficiario { get; set; }
    public int IdFamiliar { get; set; }
    public string? Parentesco { get; set; }
}
