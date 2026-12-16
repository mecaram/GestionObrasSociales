namespace GestionObrasSociales.Api.Models;

/// <summary>Valores de la columna TipoPractica de dbo.Nomenclador (se guardan sin tilde).</summary>
public static class TiposPractica
{
    public const string Medica = "Medica";
    public const string Odontologica = "Odontologica";

    public static readonly IReadOnlyList<string> Todos = [Medica, Odontologica];

    /// <summary>Devuelve el valor tal como se guarda, o null si no es válido. Acepta mayúsculas y tildes.</summary>
    public static string? Normalizar(string? tipo)
    {
        var sinTilde = tipo?.Trim().Replace('é', 'e').Replace('É', 'E').Replace('ó', 'o').Replace('Ó', 'O');
        return Todos.FirstOrDefault(t => string.Equals(t, sinTilde, StringComparison.OrdinalIgnoreCase));
    }
}
