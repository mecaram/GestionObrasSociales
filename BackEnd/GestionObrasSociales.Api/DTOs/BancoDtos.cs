using System.ComponentModel.DataAnnotations;

namespace GestionObrasSociales.Api.DTOs;

/// <summary>Banco (listado y consulta), con la cuenta y su grupo.</summary>
public record BancoDto(
    int IdBanco,
    string? Banco,
    string? Sucursal,
    string? NroCuenta,
    int? IdCuenta,
    // null si no tiene cuenta o si no existe en la tabla de cuentas.
    string? Cuenta,
    string? GrupoCuenta);

/// <summary>Datos editables de un banco (alta y modificación).</summary>
public class BancoDatosDto
{
    [Required(ErrorMessage = "El banco es obligatorio.")]
    [StringLength(50, ErrorMessage = "El banco admite hasta 50 caracteres.")]
    public string Banco { get; set; } = string.Empty;

    /// <summary>Opcional.</summary>
    [StringLength(50, ErrorMessage = "La sucursal admite hasta 50 caracteres.")]
    public string? Sucursal { get; set; }

    /// <summary>Opcional. Texto: puede tener guiones, barras o ceros adelante.</summary>
    [StringLength(50, ErrorMessage = "El número de cuenta admite hasta 50 caracteres.")]
    public string? NroCuenta { get; set; }

    /// <summary>Opcional; si se envía, tiene que existir en la tabla de cuentas.</summary>
    public int? IdCuenta { get; set; }
}
