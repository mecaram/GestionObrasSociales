import { FiltroOrden } from '../../shared/orden/orden-listado';

/** Opción para listas desplegables. */
export interface Prestador {
  idPrestador: number;
  nombre: string | null;
  /** Con guiones: "30-54229332-9". */
  cuit: string | null;
}

/** Prestador con la cantidad de liquidaciones que tiene. */
export interface PrestadorResumen extends Prestador {
  cantidadLiquidaciones: number;
}

export interface PrestadorDatos {
  nombre: string;
  cuit: string;
}

export interface FiltroPrestadores extends FiltroOrden {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}

const PESOS_CUIT = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];

/**
 * Devuelve el CUIT con guiones ("30-54229332-9") si es válido (11 dígitos y dígito verificador correcto),
 * o null si no lo es. Acepta guiones, puntos y espacios. La API hace el mismo control.
 */
export function normalizarCuit(valor: string | null | undefined): string | null {
  const digitos = (valor ?? '').replace(/[-.\s]/g, '');
  if (!/^\d{11}$/.test(digitos)) {
    return null;
  }
  const suma = PESOS_CUIT.reduce((total, peso, i) => total + peso * Number(digitos[i]), 0);
  let verificador = 11 - (suma % 11);
  verificador = verificador === 11 ? 0 : verificador;
  if (verificador === 10 || verificador !== Number(digitos[10])) {
    return null;
  }
  return `${digitos.slice(0, 2)}-${digitos.slice(2, 10)}-${digitos[10]}`;
}
