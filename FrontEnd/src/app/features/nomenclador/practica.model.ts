import { FiltroOrden } from '../../shared/orden/orden-listado';

/** Práctica del nomenclador (médica u odontológica). Honorarios y gastos son unidades, no pesos. */
export interface Practica {
  idPractica: number;
  codigo: string | null;
  nombre: string | null;
  idGrupo: number | null;
  /** null si el grupo no existe en la tabla de grupos. */
  grupo: string | null;
  honorarios: number | null;
  gastos: number | null;
  tipoPractica: string | null;
  /** Otra práctica tiene el mismo código (dato heredado de la base). */
  codigoRepetido: boolean;
  /** Otra práctica tiene el mismo nombre. */
  nombreRepetido: boolean;
}

export interface PracticaDatos {
  codigo: string;
  nombre: string;
  idGrupo: number;
  honorarios: number | null;
  gastos: number | null;
  tipoPractica: string;
}

export interface FiltroNomenclador extends FiltroOrden {
  busqueda?: string;
  idGrupo?: number | null;
  tipoPractica?: string | null;
  soloRepetidos?: boolean;
  pagina: number;
  tamanioPagina: number;
}

/** Tipos de práctica: el valor se guarda sin tilde, como en la base. */
export const TIPOS_PRACTICA = [
  { valor: 'Medica', descripcion: 'Médica' },
  { valor: 'Odontologica', descripcion: 'Odontológica' },
] as const;

/** "Medica" → "Médica". Un valor desconocido se muestra tal cual. */
export function descripcionTipoPractica(valor: string | null): string {
  return TIPOS_PRACTICA.find((t) => t.valor === valor)?.descripcion ?? valor ?? '';
}
