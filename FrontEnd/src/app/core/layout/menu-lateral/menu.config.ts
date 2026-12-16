/** Opción navegable dentro de un submenú. */
export interface OpcionMenu {
  etiqueta: string;
  ruta: string;
}

/** Submenú desplegable del menú lateral. */
export interface GrupoMenu {
  id: string;
  etiqueta: string;
  icono: 'archivos' | 'procesos';
  opciones: OpcionMenu[];
}

/**
 * Estructura del menú lateral.
 * Para sumar una pantalla, agregá su opción en el grupo que corresponda
 * (por ejemplo { etiqueta: 'Afiliados', ruta: '/archivos/afiliados' }).
 */
export const MENU: GrupoMenu[] = [
  { id: 'archivos', etiqueta: 'Archivos', icono: 'archivos', opciones: [] },
  { id: 'procesos-diarios', etiqueta: 'Procesos Diarios', icono: 'procesos', opciones: [] },
];
