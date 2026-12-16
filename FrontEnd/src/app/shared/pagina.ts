/** Página de resultados de un listado (PaginaDto de la API). */
export interface Pagina<T> {
  elementos: T[];
  total: number;
  pagina: number;
  tamanioPagina: number;
}
