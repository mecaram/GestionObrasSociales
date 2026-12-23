namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Cobranza a un beneficiario de una suscripción (Panteón o Sindicato) por un período: la suscripción y el
/// período son los del importe elegido. Mapea la tabla existente dbo.CobranzasSuscripciones.
/// La columna IdSuscripcion no se usa: no hay una tabla de suscripciones.
/// </summary>
public class CobranzaSuscripcion
{
    public int Id { get; set; }
    public DateTime? FechaCobranza { get; set; }
    public int? IdBeneficiario { get; set; }
    public int? IdImporteSuscripcion { get; set; }
    /// <summary>Importe cobrado; no cambia si después se modifica el de la suscripción.</summary>
    public decimal? Importe { get; set; }
    /// <summary>Cierre que estaba activo al dar de alta la cobranza.</summary>
    public int? IdCierre { get; set; }

    /// <summary>Número de recibo, generado por la API: es el mismo para todos los períodos que se pagan juntos.</summary>
    public int? IdRecibo { get; set; }

    public Beneficiario? Beneficiario { get; set; }
    public ImporteSuscripcion? ImporteSuscripcion { get; set; }
    public Cierre? Cierre { get; set; }
}
