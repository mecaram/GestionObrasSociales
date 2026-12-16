export type { Categoria } from '../categorias/categoria.model';
export type { Especialidad } from '../especialidades/especialidad.model';

export interface Medico {
  idMedico: number;
  nombre: string | null;
  idCategoria: string | null;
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
  idCategoria: string;
  idEspecialidad: number;
  matriculaProvincial: number | null;
  matriculaNacional: number | null;
}

export interface FiltroMedicos {
  busqueda?: string;
  idEspecialidad?: number | null;
  idCategoria?: string | null;
  pagina: number;
  tamanioPagina: number;
}
