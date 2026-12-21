namespace GestionObrasSociales.Api.Models;

/// <summary>Cuenta bancaria: banco, sucursal, número de cuenta y la cuenta (tabla Cuentas) a la que se imputa. Mapea dbo.Bancos.</summary>
public class Banco
{
    public int Id { get; set; }
    public string? Nombre { get; set; }
    public string? Sucursal { get; set; }
    public string? NroCuenta { get; set; }
    public int? IdCuenta { get; set; }

    public Cuenta? Cuenta { get; set; }
}
