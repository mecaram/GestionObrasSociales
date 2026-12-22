namespace GestionObrasSociales.Api.Services;

public enum ResultadoOperacion
{
    Ok,
    NoEncontrado,
    YaExiste,
    TieneMovimientos,
    /// <summary>Otros registros dependen de este (por ejemplo, familiares de un beneficiario).</summary>
    TieneDependientes,
    DatosInvalidos,
}

/// <summary>Resultado de un alta o modificación: el estado, el registro guardado y, si falló, el motivo.</summary>
public record Resultado<T>(ResultadoOperacion Estado, T? Valor = default, string? Detalle = null);
