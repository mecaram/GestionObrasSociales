import { FiltroOrden } from '../../shared/orden/orden-listado';

export interface Consultorio {
  idConsultorio: number;
  consultorio: string | null;
  profesional: string | null;
  importe: number | null;
}

export interface ConsultorioDatos {
  consultorio: string;
  /** null si no tiene. */
  profesional: string | null;
  /** null si no tiene. */
  importe: number | null;
}

export interface FiltroConsultorios extends FiltroOrden {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
