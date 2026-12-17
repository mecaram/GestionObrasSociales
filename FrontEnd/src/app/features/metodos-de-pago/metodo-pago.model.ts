export interface MetodoPago {
  idMetodoPago: number;
  nombre: string | null;
}

export interface MetodoPagoDatos {
  nombre: string;
}

export interface FiltroMetodosPago {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
