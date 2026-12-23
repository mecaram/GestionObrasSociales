namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Gasto compartido que se le cobra a un consultorio por un período (mes y año).
/// Mapea la tabla existente dbo.GastosCompartidos.
/// </summary>
public class GastoCompartido
{
    public int Id { get; set; }
    public DateOnly? FechaCobranza { get; set; }
    public int? PeriodoMes { get; set; }
    public int? PeriodoAnio { get; set; }
    public int? IdConsultorio { get; set; }
    public decimal? Importe { get; set; }
    /// <summary>Cierre que estaba activo al dar de alta el gasto.</summary>
    public int? IdCierre { get; set; }
    public int? IdMetodoPago { get; set; }

    public Consultorio? Consultorio { get; set; }
    public Cierre? Cierre { get; set; }
    public MetodoPago? MetodoPago { get; set; }
}
