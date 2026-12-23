import { FiltroOrden } from '../../shared/orden/orden-listado';

export interface Localidad {
  idLocalidad: number;
  nombre: string | null;
}

export interface LocalidadDatos {
  nombre: string;
}

export interface FiltroLocalidades extends FiltroOrden {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
