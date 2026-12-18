import { Renglon } from '../liquidacion.model';

export type CampoOrden = 'nroOrden' | 'fecha' | 'beneficiario' | 'practica' | 'medico' | 'valorUnitario' | 'importe';

export interface Orden {
  campo: CampoOrden;
  ascendente: boolean;
}

/** Orden inicial, igual al que devuelve la API: por fecha. */
export const ORDEN_INICIAL: Orden = { campo: 'fecha', ascendente: true };

const comparadorTexto = new Intl.Collator('es', { sensitivity: 'base', numeric: true });

function valor(renglon: Renglon, campo: CampoOrden): string | number | null {
  const v = renglon[campo];
  return typeof v === 'string' ? v.trim() || null : v;
}

/**
 * Devuelve una copia ordenada. Los vacíos van siempre al final. A igual valor desempata por fecha,
 * beneficiario y número de renglón, para que el orden sea estable.
 */
export function ordenarRenglones(renglones: readonly Renglon[], orden: Orden): Renglon[] {
  const signo = orden.ascendente ? 1 : -1;

  const comparar = (a: Renglon, b: Renglon, campo: CampoOrden): number => {
    const va = valor(a, campo);
    const vb = valor(b, campo);
    if (va === null || vb === null) {
      return va === vb ? 0 : va === null ? 1 : -1;
    }
    return typeof va === 'number' && typeof vb === 'number'
      ? va - vb
      : comparadorTexto.compare(String(va), String(vb));
  };

  return [...renglones].sort((a, b) => {
    const principal = comparar(a, b, orden.campo);
    if (principal !== 0) {
      const vacio = valor(a, orden.campo) === null || valor(b, orden.campo) === null;
      return vacio ? principal : principal * signo;
    }
    return comparar(a, b, 'fecha') || comparar(a, b, 'beneficiario') || a.idRenglon - b.idRenglon;
  });
}
