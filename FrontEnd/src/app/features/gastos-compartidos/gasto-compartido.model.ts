import { FiltroOrden } from '../../shared/orden/orden-listado';

export interface GastoCompartido {
  idGastoCompartido: number;
  /** Año-mes-día. */
  fechaCobranza: string | null;
  periodoMes: number | null;
  periodoAnio: number | null;
  idConsultorio: number | null;
  /** null si no tiene consultorio o si no existe en la tabla de consultorios. */
  consultorio: string | null;
  profesional: string | null;
  importe: number | null;
  idMetodoPago: number | null;
  /** null si no tiene método de pago o si no existe. */
  metodoPago: string | null;
  /** Cierre que estaba activo al dar de alta el gasto; lo asigna la API. */
  idCierre: number | null;
  cierreFechaApertura: string | null;
  /** Con el cierre cerrado el gasto no se puede modificar ni dar de baja. */
  cierreCerrado: boolean;
}

export interface GastoCompartidoDatos {
  /** Año-mes-día. */
  fechaCobranza: string;
  periodoMes: number;
  periodoAnio: number;
  idConsultorio: number;
  importe: number;
  idMetodoPago: number;
}

export interface FiltroGastosCompartidos extends FiltroOrden {
  idConsultorio?: number | null;
  anio?: number | null;
  pagina: number;
  tamanioPagina: number;
}
