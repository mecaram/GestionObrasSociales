namespace GestionObrasSociales.Api.Models;

/// <summary>Valores de la columna TipoCalculo de dbo.LiquidacionesDetalle.</summary>
public static class TiposCalculo
{
    public const int HonorariosYGastos = 1;
    public const int SoloHonorarios = 2;
    public const int SoloGastos = 3;

    public static string? Descripcion(int? tipo) => tipo switch
    {
        HonorariosYGastos => "Honorarios y gastos",
        SoloHonorarios => "Solo honorarios",
        SoloGastos => "Solo gastos",
        null => null,
        _ => $"Tipo {tipo}",
    };

    public static bool IncluyeHonorarios(int tipo) => tipo is HonorariosYGastos or SoloHonorarios;

    public static bool IncluyeGastos(int tipo) => tipo is HonorariosYGastos or SoloGastos;
}

/// <summary>Valores de la columna TipoPrestacion de dbo.LiquidacionesDetalle (se guardan en mayúsculas).</summary>
public static class TiposPrestacion
{
    public static readonly IReadOnlyList<string> Todos = ["AMBULATORIO", "INTERNACION"];

    /// <summary>Devuelve el valor tal como se guarda, o null si no es válido. Acepta minúsculas y tildes.</summary>
    public static string? Normalizar(string? tipo)
    {
        var valor = tipo?.Trim().ToUpperInvariant().Replace('Ó', 'O');
        return Todos.FirstOrDefault(t => t == valor);
    }
}

/// <summary>Nombres de los meses, para el título por defecto de una liquidación ("Noviembre/2026").</summary>
public static class Meses
{
    private static readonly string[] Nombres =
        ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

    public static string Nombre(int mes) => mes is >= 1 and <= 12 ? Nombres[mes - 1] : mes.ToString();
}
