using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Beneficiario tal como lo devuelve la API.</summary>
public record BeneficiarioDto(
    int IdBeneficiario,
    string NroDoc,
    string? TipoDoc,
    string? Nombre,
    int? TipoBeneficiario,
    string? TipoBeneficiarioDescripcion,
    DateOnly? FechaNacimiento,
    string? TelefonoFijo,
    string? TelefonoCelular,
    string? CorreoElectronico,
    string? Modalidad,
    bool? Titular,
    // Adhesiones: adherido a la obra social, al sindicato y/o al panteón (NULL en la base = false).
    bool ObraSocial,
    bool Sindicato,
    bool Panteon,
    // Solo en el listado: otro beneficiario tiene el mismo documento / el mismo apellido y nombres.
    bool DocumentoRepetido = false,
    bool NombreRepetido = false);

/// <summary>Datos editables de un beneficiario (alta y modificación).</summary>
public class BeneficiarioDatosDto
{
    [Required(ErrorMessage = "El número de documento es obligatorio.")]
    [RegularExpression(@"^\d{6,10}$", ErrorMessage = "El número de documento debe tener entre 6 y 10 dígitos, sin puntos.")]
    public string NroDoc { get; set; } = string.Empty;

    [Required(ErrorMessage = "El nombre es obligatorio.")]
    [StringLength(80, ErrorMessage = "El nombre admite hasta 80 caracteres.")]
    public string Nombre { get; set; } = string.Empty;

    [StringLength(10, ErrorMessage = "El tipo de documento admite hasta 10 caracteres.")]
    public string? TipoDoc { get; set; }

    [Required(ErrorMessage = "El tipo de beneficiario es obligatorio.")]
    [Range(1, 2, ErrorMessage = "El tipo de beneficiario debe ser 1 (Directo) o 2 (No Directo).")]
    public int? TipoBeneficiario { get; set; }

    public DateOnly? FechaNacimiento { get; set; }

    [StringLength(80, ErrorMessage = "El teléfono fijo admite hasta 80 caracteres.")]
    public string? TelefonoFijo { get; set; }

    [StringLength(80, ErrorMessage = "El teléfono celular admite hasta 80 caracteres.")]
    public string? TelefonoCelular { get; set; }

    [StringLength(200, ErrorMessage = "El correo electrónico admite hasta 200 caracteres.")]
    [EmailAddress(ErrorMessage = "El correo electrónico no es válido.")]
    public string? CorreoElectronico { get; set; }

    /// <summary>Opcional: Activo o Jubilado.</summary>
    [RegularExpression("^(Activo|Jubilado)$", ErrorMessage = "La modalidad debe ser Activo o Jubilado.")]
    public string? Modalidad { get; set; }

    public bool? Titular { get; set; }

    /// <summary>Adherido a la obra social. Si no se envía, falso.</summary>
    public bool ObraSocial { get; set; }

    /// <summary>Adherido al sindicato. Si no se envía, falso.</summary>
    public bool Sindicato { get; set; }

    /// <summary>Adherido al panteón. Si no se envía, falso.</summary>
    public bool Panteon { get; set; }
}
