/** Práctica del nomenclador odontológico. Total = Arancel + Diferenciado (lo calcula la API). */
export interface PracticaOdontologica {
  idPractica: number;
  codigo: string | null;
  nombre: string | null;
  arancel: number | null;
  diferenciado: number | null;
  total: number | null;
  /** Fecha y hora de la última modificación (ISO, sin zona horaria). */
  fecha: string | null;
}

export interface PracticaOdontologicaDatos {
  codigo: string;
  nombre: string;
  arancel: number | null;
  diferenciado: number | null;
}

export interface FiltroNomencladorOdontologico {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}

/** "2021-02-03T11:56:39.29" → "03/02/2021 11:56", sin pasar por Date para evitar corrimientos de zona horaria. */
export function formatearFechaHora(iso: string | null): string {
  if (!iso) {
    return '';
  }
  const [fecha, hora = ''] = iso.split('T');
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}${hora ? ' ' + hora.slice(0, 5) : ''}`;
}
