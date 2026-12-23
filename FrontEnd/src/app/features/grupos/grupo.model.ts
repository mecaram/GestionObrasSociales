import { FiltroOrden } from '../../shared/orden/orden-listado';

/**
 * Grupo de prácticas del nomenclador. En la base, los importes con sufijo D son
 * para beneficiarios Directos y los de sufijo M para No Directos.
 */
export interface Grupo {
  idGrupo: number;
  nombre: string | null;
  tipo: string | null;
  honorariosDirecto: number | null;
  gastosDirecto: number | null;
  honorariosNoDirecto: number | null;
  gastosNoDirecto: number | null;
}

export interface GrupoDatos {
  nombre: string;
  tipo: string;
  honorariosDirecto: number | null;
  gastosDirecto: number | null;
  honorariosNoDirecto: number | null;
  gastosNoDirecto: number | null;
}

export interface FiltroGrupos extends FiltroOrden {
  busqueda?: string;
  tipo?: string | null;
  pagina: number;
  tamanioPagina: number;
}

/** Opción para listas desplegables. */
export interface GrupoResumen {
  idGrupo: number;
  nombre: string | null;
}
