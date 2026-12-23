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
    id: 'procesos-diarios',
    etiqueta: 'Procesos Diarios',
    icono: 'procesos',
    opciones: [
      { etiqueta: 'Liquidaciones', ruta: '/procesos/liquidaciones' },
      { etiqueta: 'Cobranzas de suscripciones', ruta: '/procesos/cobranzas-suscripciones' },
      { etiqueta: 'Cierres', ruta: '/procesos/cierres' },
    ],
  },
  {
    id: 'archivos',
    etiqueta: 'Archivos',
    icono: 'archivos',
    opciones: [
      { etiqueta: 'Beneficiarios', ruta: '/archivos/beneficiarios' },
      { etiqueta: 'Familiares', ruta: '/archivos/familiares' },
      { etiqueta: 'Médicos', ruta: '/archivos/medicos' },
      { etiqueta: 'Especialidades', ruta: '/archivos/especialidades' },
      { etiqueta: 'Grupos', ruta: '/archivos/grupos' },
      { etiqueta: 'Nomenclador', ruta: '/archivos/nomenclador' },
      { etiqueta: 'Prestadores', ruta: '/archivos/prestadores' },
      { etiqueta: 'Métodos de pago', ruta: '/archivos/metodos-de-pago' },
      { etiqueta: 'Consultorios', ruta: '/archivos/consultorios' },
      { etiqueta: 'Servicios', ruta: '/archivos/servicios' },
      { etiqueta: 'Gastos compartidos', ruta: '/archivos/gastos-compartidos' },
      { etiqueta: 'Localidades', ruta: '/archivos/localidades' },
      { etiqueta: 'Empresas', ruta: '/archivos/empresas' },
      { etiqueta: 'Proveedores', ruta: '/archivos/proveedores' },
      { etiqueta: 'Cuentas', ruta: '/archivos/cuentas' },
      { etiqueta: 'Bancos', ruta: '/archivos/bancos' },
      { etiqueta: 'Importes de suscripciones', ruta: '/archivos/importes-suscripciones' },
    ],
  },
];
