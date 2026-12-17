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
  {
    id: 'archivos',
    etiqueta: 'Archivos',
    icono: 'archivos',
    opciones: [
      { etiqueta: 'Beneficiarios', ruta: '/archivos/beneficiarios' },
      { etiqueta: 'Médicos', ruta: '/archivos/medicos' },
      { etiqueta: 'Especialidades', ruta: '/archivos/especialidades' },
      { etiqueta: 'Grupos', ruta: '/archivos/grupos' },
      { etiqueta: 'Nomenclador', ruta: '/archivos/nomenclador' },
      { etiqueta: 'Prestadores', ruta: '/archivos/prestadores' },
      { etiqueta: 'Métodos de pago', ruta: '/archivos/metodos-de-pago' },
    ],
  },
  {
    id: 'procesos-diarios',
    etiqueta: 'Procesos Diarios',
    icono: 'procesos',
    opciones: [{ etiqueta: 'Liquidaciones', ruta: '/procesos/liquidaciones' }],
  },
];
