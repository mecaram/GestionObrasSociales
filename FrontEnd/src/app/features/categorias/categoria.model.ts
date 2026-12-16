export interface Categoria {
  idCategoria: string;
  diferenciado: number | null;
  cantidadMedicos: number;
}

export interface CategoriaDatos {
  diferenciado: number | null;
}

export interface CategoriaCrear extends CategoriaDatos {
  idCategoria: string;
}
