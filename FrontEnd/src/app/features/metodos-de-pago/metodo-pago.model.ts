import { FiltroOrden } from '../../shared/orden/orden-listado';

export interface MetodoPago {
  idMetodoPago: number;
  nombre: string | null;
}

export interface MetodoPagoDatos {
  nombre: string;
}

export interface FiltroMetodosPago extends FiltroOrden {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
