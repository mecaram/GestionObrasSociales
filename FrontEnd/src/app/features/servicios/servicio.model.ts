import { FiltroOrden } from '../../shared/orden/orden-listado';
import { Consultorio } from '../consultorios/consultorio.model';

export interface Servicio {
  idServicio: number;
  servicio: string | null;
  idConsultorio: number | null;
  /** null si no tiene consultorio o si no existe en la tabla de consultorios. */
  consultorio: string | null;
  profesional: string | null;
  importe: number | null;
  cantidad: number | null;
  /** Importe × cantidad, calculado por la API. */
  total: number | null;
  /** Fecha del último alta o modificación (año-mes-día). */
  actualizacion: string | null;
}

/** Datos que carga el usuario; total y fecha de actualización los completa la API. */
export interface ServicioDatos {
  servicio: string;
  idConsultorio: number;
  importe: number;
  cantidad: number;
}

export interface FiltroServicios extends FiltroOrden {
  busqueda?: string;
  idConsultorio?: number | null;
  pagina: number;
  tamanioPagina: number;
}

/** Texto de un consultorio para listas: "Consultorio – Profesional". */
export function describirConsultorio(c: Pick<Consultorio, 'consultorio' | 'profesional'>): string {
  return [c.consultorio, c.profesional].filter((t) => !!t).join(' – ');
}
