namespace GestionObrasSociales.Api.Models;

/// <summary>Validación y formato del CUIT (11 dígitos, el último es verificador).</summary>
public static class Cuit
{
    private static readonly int[] Pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

    /// <summary>
    /// Devuelve el CUIT con guiones ("30-54229332-9"), o null si no es válido.
    /// Acepta guiones, puntos y espacios.
    /// </summary>
    public static string? Normalizar(string? cuit)
    {
        var digitos = new string((cuit ?? string.Empty).Where(c => !"-. ".Contains(c)).ToArray());
        if (digitos.Length != 11 || !digitos.All(char.IsAsciiDigit))
        {
            return null;
        }

        var suma = Pesos.Select((peso, i) => peso * (digitos[i] - '0')).Sum();
        var verificador = 11 - suma % 11;
        verificador = verificador == 11 ? 0 : verificador;
        if (verificador == 10 || verificador != digitos[10] - '0')
        {
            return null;
        }

        return $"{digitos[..2]}-{digitos[2..10]}-{digitos[10]}";
    }
}
