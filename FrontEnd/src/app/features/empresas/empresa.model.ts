import { FiltroOrden } from '../../shared/orden/orden-listado';

export interface Empresa {
  idEmpresa: number;
  empresa: string | null;
  /** Con guiones: "30-54229332-9". */
  cuit: string | null;
  domicilio: string | null;
  telefono: string | null;
  idLocalidad: number | null;
  /** null si no tiene localidad o si no existe en la tabla de localidades. */
  localidad: string | null;
}

export interface EmpresaDatos {
  empresa: string;
  cuit: string | null;
  domicilio: string | null;
  telefono: string | null;
  idLocalidad: number | null;
}

export interface FiltroEmpresas extends FiltroOrden {
  busqueda?: string;
  idLocalidad?: number | null;
  pagina: number;
  tamanioPagina: number;
}
