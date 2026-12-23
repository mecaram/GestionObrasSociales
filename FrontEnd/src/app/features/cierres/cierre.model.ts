/** Cierre. El activo es el que la API asigna a los gastos compartidos, cobranzas y detalles de liquidaciones nuevos. */
export interface Cierre {
  idCierre: number;
  fechaApertura: string | null;
  /** null mientras está abierto. */
  fechaCierre: string | null;
  cerrado: boolean;
  activo: boolean;
  cantidadGastos: number;
  totalGastos: number;
  /** Detalles de liquidaciones. */
  cantidadDetalles: number;
  /** Cobranzas de suscripciones. */
  cantidadCobranzas: number;
  totalCobranzas: number;
}
