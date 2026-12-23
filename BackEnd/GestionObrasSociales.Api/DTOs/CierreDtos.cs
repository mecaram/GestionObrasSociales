namespace GestionObrasSociales.Api.DTOs;

/// <summary>Cierre, con lo que tiene cargado.</summary>
public record CierreDto(
    int IdCierre,
    DateTime? FechaApertura,
    // null mientras está abierto.
    DateTime? FechaCierre,
    bool Cerrado,
    bool Activo,
    int CantidadGastos,
    decimal TotalGastos,
    // Detalles de liquidaciones.
    int CantidadDetalles,
    // Cobranzas de suscripciones.
    int CantidadCobranzas,
    decimal TotalCobranzas);
