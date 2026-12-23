import { MESES } from '../liquidaciones/liquidacion.model';

export interface ImporteSuscripcion {
  idImporteSuscripcion: number;
  /** "Panteon" o "Sindicato", tal como se guarda. */
  suscripcion: string | null;
  /** "Panteón" o "Sindicato". */
  suscripcionDescripcion: string | null;
  periodoAnio: number | null;
  periodoMes: number | null;
  importe: number | null;
}

export interface ImporteSuscripcionDatos {
  suscripcion: string;
  periodoAnio: number;
  periodoMes: number;
  importe: number;
}

export interface FiltroImportesSuscripciones {
  suscripcion?: string;
  anio?: number | null;
  pagina: number;
  tamanioPagina: number;
}

/** Suscripciones con importe: valor que se guarda y texto que se muestra. */
export const SUSCRIPCIONES = [
  { valor: 'Panteon', descripcion: 'Panteón' },
  { valor: 'Sindicato', descripcion: 'Sindicato' },
] as const;

/** Período para mostrar: "Diciembre/2026". */
export function describirPeriodo(mes: number | null, anio: number | null): string {
  if (!mes || !anio) {
    return '—';
  }
  return `${MESES[mes - 1] ?? mes}/${anio}`;
}
