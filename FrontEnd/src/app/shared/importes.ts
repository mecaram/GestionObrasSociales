const formato = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 2 });

/** Formatea un importe en pesos ("$ 1.234,50"); un importe vacío se muestra como "—". */
export function formatearImporte(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? '—' : formato.format(valor);
}

/**
 * Convierte lo que escribe el usuario en un importe. Acepta coma o punto decimal
 * ("1234,5", "1234.50") y separadores de miles ("1.234,50"). Vacío → null;
 * texto que no es un número → NaN.
 */
export function leerImporte(texto: string | null | undefined): number | null {
  const limpio = (texto ?? '').replace(/\s|\$/g, '');
  if (limpio === '') {
    return null;
  }
  // Si tiene coma, la coma es el decimal y los puntos son miles.
  const normalizado = limpio.includes(',') ? limpio.replace(/\./g, '').replace(',', '.') : limpio;
  return /^\d+(\.\d{1,4})?$/.test(normalizado) ? Number(normalizado) : NaN;
}

/** Muestra un importe para editarlo en un campo de texto ("1234,5"). */
export function importeParaEditar(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? '' : String(valor).replace('.', ',');
}

const formatoUnidades = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

/** Formatea una cantidad de unidades ("1.234,5"); vacío se muestra como "—". */
export function formatearUnidades(valor: number | null | undefined): string {
  return valor === null || valor === undefined ? '—' : formatoUnidades.format(valor);
}
