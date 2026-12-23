import { FiltroOrden } from '../../shared/orden/orden-listado';

export type { Especialidad } from '../especialidades/especialidad.model';

export interface Medico {
  idMedico: number;
  nombre: string | null;
  /** null cuando no tiene (el sistema original guarda 0). */
  matriculaProvincial: number | null;
  matriculaNacional: number | null;
  idEspecialidad: number | null;
  /** null si la especialidad no existe en la tabla de especialidades. */
  especialidad: string | null;
}

/** Datos editables (alta y modificación). */
export interface MedicoDatos {
  nombre: string;
  idEspecialidad: number;
  matriculaProvincial: number | null;
  matriculaNacional: number | null;
}

export interface FiltroMedicos extends FiltroOrden {
  busqueda?: string;
  idEspecialidad?: number | null;
  pagina: number;
  tamanioPagina: number;
}

/** Opción para listas desplegables. */
export interface MedicoResumen {
  idMedico: number;
  nombre: string | null;
}
