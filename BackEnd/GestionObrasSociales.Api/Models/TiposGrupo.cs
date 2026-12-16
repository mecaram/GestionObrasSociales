namespace GestionObrasSociales.Api.Models;

/// <summary>Valores admitidos en la columna Tipo de dbo.Grupos.</summary>
public static class TiposGrupo
{
    public static readonly IReadOnlyList<string> Todos = ["Ambulatorio", "Internación", "Odontología"];

    /// <summary>Devuelve el valor tal como se guarda (con mayúsculas y acentos), o null si no es válido.</summary>
    public static string? Normalizar(string? tipo) =>
        Todos.FirstOrDefault(t => string.Equals(t, tipo?.Trim(), StringComparison.CurrentCultureIgnoreCase));
}
