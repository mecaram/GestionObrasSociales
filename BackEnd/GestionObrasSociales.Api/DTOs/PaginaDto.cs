namespace GestionObrasSociales.Api.DTOs;

/// <summary>Página de resultados de un listado.</summary>
public record PaginaDto<T>(IReadOnlyList<T> Elementos, int Total, int Pagina, int TamanioPagina);
