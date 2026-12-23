import { FiltroOrden } from '../../shared/orden/orden-listado';
import { describirPeriodo } from '../importes-suscripciones/importe-suscripcion.model';

/** Cobranza a un beneficiario de una suscripción (Panteón o Sindicato) por un período. */
export interface CobranzaSuscripcion {
  idCobranzaSuscripcion: number;
  /** Número de recibo, generado por la API: agrupa los períodos que se pagaron juntos. */
  idRecibo: number | null;
  /** Año-mes-día. */
  fechaCobranza: string | null;
  idBeneficiario: number | null;
  /** Nombre y documento son null si el beneficiario no existe. */
  beneficiario: string | null;
  beneficiarioNroDoc: string | null;
  idImporteSuscripcion: number | null;
  /** Suscripción y período son null si el importe de suscripción no existe. */
  suscripcion: string | null;
  suscripcionDescripcion: string | null;
  periodoAnio: number | null;
  periodoMes: number | null;
  importe: number | null;
  /** Cierre que estaba activo al dar de alta la cobranza; lo asigna la API. */
  idCierre: number | null;
  cierreFechaApertura: string | null;
  /** Con el cierre cerrado la cobranza no se puede modificar ni dar de baja. */
  cierreCerrado: boolean;
}

/** Alta: los períodos que un beneficiario paga juntos, en un mismo recibo. */
export interface ReciboDatos {
  fechaCobranza: string;
  idBeneficiario: number;
  periodos: { idImporteSuscripcion: number; importe: number }[];
}

export interface CobranzaSuscripcionDatos {
  fechaCobranza: string;
  idBeneficiario: number;
  idImporteSuscripcion: number;
  importe: number;
}

export interface FiltroCobranzasSuscripciones extends FiltroOrden {
  busqueda?: string;
  suscripcion?: string;
  anio?: number | null;
  recibo?: number | null;
  pagina: number;
  tamanioPagina: number;
}

/** "Sindicato Enero/2027". */
export function describirSuscripcion(
  s: Pick<CobranzaSuscripcion, 'suscripcionDescripcion' | 'periodoMes' | 'periodoAnio'>,
): string {
  return s.suscripcionDescripcion ? `${s.suscripcionDescripcion} ${describirPeriodo(s.periodoMes, s.periodoAnio)}` : '—';
}
