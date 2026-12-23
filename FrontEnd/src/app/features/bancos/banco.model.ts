import { FiltroOrden } from '../../shared/orden/orden-listado';

export interface Banco {
  idBanco: number;
  banco: string | null;
  sucursal: string | null;
  nroCuenta: string | null;
  idCuenta: number | null;
  /** null si no tiene cuenta o si no existe en la tabla de cuentas. */
  cuenta: string | null;
  grupoCuenta: string | null;
}

export interface BancoDatos {
  banco: string;
  sucursal: string | null;
  nroCuenta: string | null;
  idCuenta: number | null;
}

export interface FiltroBancos extends FiltroOrden {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
