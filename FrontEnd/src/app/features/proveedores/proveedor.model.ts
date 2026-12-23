import { FiltroOrden } from '../../shared/orden/orden-listado';

export interface Proveedor {
  idProveedor: number;
  nombre: string | null;
}

export interface ProveedorDatos {
  nombre: string;
}

export interface FiltroProveedores extends FiltroOrden {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
