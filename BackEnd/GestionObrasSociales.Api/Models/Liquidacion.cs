namespace GestionObrasSociales.Api.Models;

/// <summary>Cabecera de una liquidación mensual. Mapea la tabla existente dbo.Liquidaciones.</summary>
public class Liquidacion
{
    public int Id { get; set; }
    public int? PeriodoMes { get; set; }
    public int? PeriodoAnio { get; set; }
    public string? Titulo { get; set; }
    public int? IdPrestador { get; set; }
    public DateOnly? FechaLiquidacion { get; set; }

    public Prestador? Prestador { get; set; }
    public List<LiquidacionDetalle> Detalle { get; set; } = [];
}
