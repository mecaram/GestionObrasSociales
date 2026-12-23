import { FiltroOrden } from '../../shared/orden/orden-listado';

/** Opción para listas desplegables. */
export interface Especialidad {
  idEspecialidad: number;
  nombre: string | null;
}

/** Especialidad con la cantidad de médicos que la tienen asignada. */
export interface EspecialidadResumen extends Especialidad {
  cantidadMedicos: number;
}

export interface EspecialidadDatos {
  nombre: string;
}

export interface FiltroEspecialidades extends FiltroOrden {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
