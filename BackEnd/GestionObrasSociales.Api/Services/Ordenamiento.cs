using System.Linq.Expressions;

namespace GestionObrasSociales.Api.Services;

/// <summary>Orden ascendente o descendente por la columna que se elige en un listado.</summary>
internal static class Ordenamiento
{
    public static IOrderedQueryable<T> Por<T, TCampo>(
        this IQueryable<T> consulta, Expression<Func<T, TCampo>> campo, bool descendente) =>
        descendente ? consulta.OrderByDescending(campo) : consulta.OrderBy(campo);

    public static IOrderedQueryable<T> LuegoPor<T, TCampo>(
        this IOrderedQueryable<T> consulta, Expression<Func<T, TCampo>> campo, bool descendente) =>
        descendente ? consulta.ThenByDescending(campo) : consulta.ThenBy(campo);
}
