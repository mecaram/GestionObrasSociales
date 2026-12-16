namespace GestionObrasSociales.Api.Models;

/// <summary>Valores de la columna TipoBeneficiario de dbo.Beneficiarios.</summary>
public static class TiposBeneficiario
{
    public const int Directo = 1;
    public const int NoDirecto = 2;

    public static string? Descripcion(int? tipo) => tipo switch
    {
        Directo => "Directo",
        NoDirecto => "No Directo",
        null => null,
        _ => $"Tipo {tipo}",
    };
}
