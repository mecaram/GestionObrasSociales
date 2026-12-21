namespace GestionObrasSociales.Api.Models;

/// <summary>
/// Importe de la cuota de una suscripción (Panteon o Sindicato) para un período (mes y año).
/// Mapea la tabla existente dbo.ImportesCuota.
/// </summary>
public class ImporteCuota
{
    public int Id { get; set; }
    public string? Suscripcion { get; set; }
    public int? PeriodoAnio { get; set; }
    public int? PeriodoMes { get; set; }
    public decimal? Importe { get; set; }
}

/// <summary>Suscripciones con cuota. Se guardan tal cual en ImportesCuota.Suscripcion.</summary>
public static class Suscripciones
{
    public const string Panteon = "Panteon";
    public const string Sindicato = "Sindicato";

    public static readonly string[] Todas = [Panteon, Sindicato];

    /// <summary>Texto para mostrar ("Panteón").</summary>
    public static string? Descripcion(string? suscripcion) => suscripcion switch
    {
        Panteon => "Panteón",
        Sindicato => "Sindicato",
        _ => suscripcion,
    };
}
