namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Beneficiario de la obra social. Mapea la tabla existente dbo.Beneficiarios;
/// ver la configuración en AppDbContext.
/// </summary>
public class Beneficiario
{
    public string NroDoc { get; set; } = string.Empty;
    public string? TipoDoc { get; set; }
    public string? Nombre { get; set; }
    public int? TipoBeneficiario { get; set; }
    public DateOnly? FechaNacimiento { get; set; }
    public string? TelefonoFijo { get; set; }
    public string? TelefonoCelular { get; set; }
    public string? CorreoElectronico { get; set; }
    public string? Modalidad { get; set; }
    public bool? Titular { get; set; }
}
