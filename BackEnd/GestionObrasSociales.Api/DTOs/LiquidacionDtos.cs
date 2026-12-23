using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Cabecera de una liquidación con la cantidad de renglones y el total (suma de Cantidad × Valor unitario).</summary>
public record LiquidacionDto(
    int IdLiquidacion,
    int? PeriodoMes,
    int? PeriodoAnio,
    string? Titulo,
    int? IdPrestador,
    string? Prestador,
    DateOnly? FechaLiquidacion,
    int CantidadRenglones,
    decimal Total);

/// <summary>Datos editables de la cabecera de una liquidación.</summary>
public class LiquidacionDatosDto
{
    [Required(ErrorMessage = "El mes es obligatorio.")]
    [Range(1, 12, ErrorMessage = "El mes debe estar entre 1 y 12.")]
    public int? PeriodoMes { get; set; }

    [Required(ErrorMessage = "El año es obligatorio.")]
    [Range(2000, 2100, ErrorMessage = "El año debe estar entre 2000 y 2100.")]
    public int? PeriodoAnio { get; set; }

    /// <summary>Si se deja vacío, se arma con el período ("Noviembre/2026").</summary>
    [StringLength(50, ErrorMessage = "El título admite hasta 50 caracteres.")]
    public string? Titulo { get; set; }

    [Required(ErrorMessage = "El prestador es obligatorio.")]
    public int? IdPrestador { get; set; }

    [Required(ErrorMessage = "La fecha de liquidación es obligatoria.")]
    public DateOnly? FechaLiquidacion { get; set; }
}

/// <summary>Renglón de una liquidación. Importe = Cantidad × ValorUnitario.</summary>
public record RenglonLiquidacionDto(
    int IdRenglon,
    int? IdLiquidacion,
    DateOnly? Fecha,
    string? TipoDoc,
    string? NroDoc,
    string? Beneficiario,
    int? TipoBeneficiario,
    string? IdCodigo,
    string? Practica,
    int? IdGrupo,
    string? TipoPrestacion,
    int? TipoCalculo,
    string? TipoCalculoDescripcion,
    decimal? Honorarios,
    int? CantHonorarios,
    decimal? SubTotalHonorarios,
    decimal? Gastos,
    int? CantGastos,
    decimal? SubTotalGastos,
    int? Cantidad,
    decimal? ValorUnitario,
    decimal Importe,
    int? IdMedico,
    string? Medico,
    int? NroComprobante,
    bool ComprobanteParcial,
    decimal? Reintegrado,
    int? IdMetodoPago,
    // null si no tiene método de pago o si no existe en la tabla de métodos de pago.
    string? MetodoPago,
    // Lo asigna la API en el alta; null en los renglones anteriores a los cierres.
    int? IdCierre,
    // Con el cierre cerrado el renglón no se puede modificar ni eliminar.
    bool CierreCerrado,
    // Posición del renglón en su liquidación según el orden de carga (1, 2, 3…), aunque se hayan borrado otros.
    int NroOrden);

/// <summary>Datos que carga el usuario en un renglón. El resto (beneficiario, práctica, valores) lo completa la API.</summary>
public class RenglonLiquidacionDatosDto
{
    [Required(ErrorMessage = "La fecha es obligatoria.")]
    public DateOnly? Fecha { get; set; }

    [Required(ErrorMessage = "El documento del beneficiario es obligatorio.")]
    [RegularExpression(@"^\d{6,10}$", ErrorMessage = "El documento debe tener entre 6 y 10 dígitos, sin puntos.")]
    public string NroDoc { get; set; } = string.Empty;

    [Required(ErrorMessage = "El código de práctica es obligatorio.")]
    [RegularExpression(@"^\d{1,10}$", ErrorMessage = "El código de práctica debe tener hasta 10 dígitos.")]
    public string IdCodigo { get; set; } = string.Empty;

    [Required(ErrorMessage = "El médico es obligatorio.")]
    public int? IdMedico { get; set; }

    [Required(ErrorMessage = "El tipo de prestación es obligatorio.")]
    public string TipoPrestacion { get; set; } = string.Empty;

    [Required(ErrorMessage = "El tipo de cálculo es obligatorio.")]
    [Range(1, 3, ErrorMessage = "El tipo de cálculo debe ser 1, 2 o 3.")]
    public int? TipoCalculo { get; set; }

    [Required(ErrorMessage = "La cantidad es obligatoria.")]
    [Range(1, 9999, ErrorMessage = "La cantidad debe estar entre 1 y 9999.")]
    public int? Cantidad { get; set; }

    /// <summary>Mayor que cero. Si se deja vacío, se usa el valor sugerido (que también tiene que ser mayor que cero).</summary>
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El valor unitario debe ser mayor que cero.")]
    public decimal? ValorUnitario { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "El número de comprobante debe ser mayor que cero.")]
    public int? NroComprobante { get; set; }

    /// <summary>El comprobante es parcial. Si no se envía, falso.</summary>
    public bool ComprobanteParcial { get; set; }

    /// <summary>Importe reintegrado, mayor que cero; vacío si no hubo reintegro.</summary>
    [Range(typeof(decimal), "0.01", "922337203685477", ErrorMessage = "El importe reintegrado debe ser mayor que cero; si no hubo reintegro, dejalo vacío.")]
    public decimal? Reintegrado { get; set; }

    /// <summary>Opcional; si se envía, tiene que existir en la tabla de métodos de pago.</summary>
    public int? IdMetodoPago { get; set; }
}

/// <summary>
/// Datos que la API completa para un renglón a partir del documento, el código y el tipo de cálculo:
/// lo que se encontró (null si no existe) y el valor unitario sugerido.
/// </summary>
public record CalculoRenglonDto(
    string? Beneficiario,
    int? TipoBeneficiario,
    string? TipoBeneficiarioDescripcion,
    string? Practica,
    int? IdGrupo,
    string? Grupo,
    decimal Honorarios,
    int CantHonorarios,
    decimal SubTotalHonorarios,
    decimal Gastos,
    int CantGastos,
    decimal SubTotalGastos,
    decimal ValorSugerido);
