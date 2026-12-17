/** Formatea una fecha de la API ("2026-11-24") como "24/11/2026"; vacío se muestra como "—". */
export function formatearFecha(valor: string | null | undefined): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor ?? '');
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : '—';
}

/** Fecha de hoy en el formato de la API y de los campos de fecha ("2026-11-24"), en hora local. */
export function hoy(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
