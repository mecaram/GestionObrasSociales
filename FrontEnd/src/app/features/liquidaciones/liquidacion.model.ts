import { FiltroOrden } from '../../shared/orden/orden-listado';

export type { Prestador } from '../prestadores/prestador.model';

export interface Liquidacion {
  idLiquidacion: number;
  periodoMes: number | null;
  periodoAnio: number | null;
  titulo: string | null;
  idPrestador: number | null;
  /** null si el prestador no existe en la tabla de prestadores. */
  prestador: string | null;
  fechaLiquidacion: string | null;
  cantidadRenglones: number;
  /** Suma de cantidad × valor unitario de los renglones. */
  total: number;
}

/** Datos editables de la cabecera (alta y modificación). */
export interface LiquidacionDatos {
  periodoMes: number;
  periodoAnio: number;
  /** Vacío: la API lo arma con el período ("Noviembre/2026"). */
  titulo: string | null;
  idPrestador: number;
  fechaLiquidacion: string;
}

export interface FiltroLiquidaciones extends FiltroOrden {
  busqueda?: string;
  anio?: number | null;
  idPrestador?: number | null;
  pagina: number;
  tamanioPagina: number;
}

export interface Renglon {
  idRenglon: number;
  idLiquidacion: number | null;
  fecha: string | null;
  tipoDoc: string | null;
  nroDoc: string | null;
  beneficiario: string | null;
  tipoBeneficiario: number | null;
  idCodigo: string | null;
  practica: string | null;
  idGrupo: number | null;
  tipoPrestacion: string | null;
  tipoCalculo: number | null;
  tipoCalculoDescripcion: string | null;
  /** Valor por unidad. */
  honorarios: number | null;
  /** Unidades. */
  cantHonorarios: number | null;
  subTotalHonorarios: number | null;
  gastos: number | null;
  cantGastos: number | null;
  subTotalGastos: number | null;
  cantidad: number | null;
  valorUnitario: number | null;
  /** Cantidad × valor unitario. */
  importe: number;
  idMedico: number | null;
  /** null si el médico no existe en la tabla de médicos. */
  medico: string | null;
  nroComprobante: number | null;
  /** El comprobante cubre solo una parte de la práctica. */
  comprobanteParcial: boolean;
  /** Importe reintegrado; null si no hubo reintegro. */
  reintegrado: number | null;
  idMetodoPago: number | null;
  /** null si no tiene método de pago o si no existe en la tabla de métodos de pago. */
  metodoPago: string | null;
  /** Con el cierre cerrado el detalle no se puede modificar ni eliminar. */
  cierreCerrado: boolean;
  /** Posición en la liquidación según el orden de carga (1, 2, 3…). */
  nroOrden: number;
}

/** Datos que carga el usuario en un renglón; el resto lo completa la API. */
export interface RenglonDatos {
  fecha: string;
  nroDoc: string;
  idCodigo: string;
  idMedico: number;
  tipoPrestacion: string;
  tipoCalculo: number;
  cantidad: number;
  /** Vacío: la API usa el valor sugerido. */
  valorUnitario: number | null;
  nroComprobante: number | null;
  comprobanteParcial: boolean;
  reintegrado: number | null;
  idMetodoPago: number | null;
}

/** Lo que la API completa para un renglón y el valor unitario sugerido. */
export interface CalculoRenglon {
  beneficiario: string | null;
  tipoBeneficiario: number | null;
  tipoBeneficiarioDescripcion: string | null;
  practica: string | null;
  idGrupo: number | null;
  grupo: string | null;
  honorarios: number;
  cantHonorarios: number;
  subTotalHonorarios: number;
  gastos: number;
  cantGastos: number;
  subTotalGastos: number;
  valorSugerido: number;
}

export const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
] as const;

/** "Noviembre 2026"; si falta el mes o el año, lo que haya. */
export function nombrePeriodo(mes: number | null, anio: number | null): string {
  const nombreMes = mes !== null && mes >= 1 && mes <= 12 ? MESES[mes - 1] : null;
  return [nombreMes, anio].filter((p) => p !== null).join(' ') || '—';
}

export const TIPOS_PRESTACION = [
  { valor: 'AMBULATORIO', descripcion: 'Ambulatorio' },
  { valor: 'INTERNACION', descripcion: 'Internación' },
] as const;

export function descripcionTipoPrestacion(valor: string | null): string {
  return TIPOS_PRESTACION.find((t) => t.valor === valor)?.descripcion ?? valor ?? '—';
}

export const TIPOS_CALCULO = [
  { valor: 1, descripcion: 'Honorarios y gastos' },
  { valor: 2, descripcion: 'Solo honorarios' },
  { valor: 3, descripcion: 'Solo gastos' },
] as const;
