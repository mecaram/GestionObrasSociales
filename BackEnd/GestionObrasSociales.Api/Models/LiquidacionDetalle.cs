namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Renglón de una liquidación. Mapea la tabla existente dbo.LiquidacionesDetalle.
/// Los datos del beneficiario y de la práctica se copian al cargar el renglón, para que
/// la liquidación no cambie si después se modifican esas tablas. Honorarios y Gastos son
/// valores por unidad (del grupo); CantHonorarios y CantGastos, unidades (del nomenclador).
/// El importe del renglón es Cantidad × ValorUnitario.
/// </summary>
public class LiquidacionDetalle
{
    public int Id { get; set; }
    public int? IdLiquidacion { get; set; }
    public string? TipoDoc { get; set; }
    public string? NroDoc { get; set; }
    public string? Beneficiario { get; set; }
    public int? TipoBeneficiario { get; set; }
    public DateOnly? Fecha { get; set; }
    public string? IdCodigo { get; set; }
    public string? Nombre { get; set; }
    public int? IdGrupo { get; set; }
    public string? TipoPrestacion { get; set; }
    public int? TipoCalculo { get; set; }
    public decimal? Gastos { get; set; }
    public int? CantGastos { get; set; }
    public decimal? SubTotalPrecioGastos { get; set; }
    public decimal? Honorarios { get; set; }
    public int? CantHonorarios { get; set; }
    public decimal? SubTotalPrecioHonorarios { get; set; }
    public int? Cantidad { get; set; }
    public decimal? ValorUnitario { get; set; }
    public int? IdMedico { get; set; }
    public int? NroComprobante { get; set; }
    /// <summary>El comprobante cubre solo una parte de la práctica. La columna admite NULL, que se toma como falso.</summary>
    public bool? ComprobanteParcial { get; set; }
    public decimal? Reintegrado { get; set; }
    public int? IdMetodoPago { get; set; }
    /// <summary>Cierre que estaba activo al agregar el renglón; NULL en los anteriores a los cierres.</summary>
    public int? IdCierre { get; set; }

    public Medico? Medico { get; set; }
    public MetodoPago? MetodoPago { get; set; }
}
