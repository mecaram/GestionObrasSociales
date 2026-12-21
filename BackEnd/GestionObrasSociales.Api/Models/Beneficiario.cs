namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Beneficiario de la obra social. Mapea la tabla existente dbo.Beneficiarios;
/// ver la configuración en AppDbContext. La clave es Id (identidad); el número de
/// documento no es clave, pero la API no permite repetirlo.
/// </summary>
public class Beneficiario
{
    public int Id { get; set; }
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

    // Adhesiones. Las columnas admiten NULL, que se toma como "no adherido".
    public bool? ObraSocial { get; set; }
    public bool? Sindicato { get; set; }
    public bool? Panteon { get; set; }
}
