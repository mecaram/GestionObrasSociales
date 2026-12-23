import { Routes } from '@angular/router';

export const IMPORTES_SUSCRIPCIONES_ROUTES: Routes = [
  {
    path: '',
    title: 'Importes de suscripciones',
    loadComponent: () => import('./listado/importes-suscripciones-listado').then((m) => m.ImportesSuscripcionesListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo importe de suscripción',
    loadComponent: () => import('./formulario/importe-suscripcion-formulario').then((m) => m.ImporteSuscripcionFormulario),
  },
  {
    path: ':idImporteSuscripcion',
    title: 'Importe de suscripción',
    loadComponent: () => import('./detalle/importe-suscripcion-detalle').then((m) => m.ImporteSuscripcionDetalle),
  },
  {
    path: ':idImporteSuscripcion/editar',
    title: 'Modificar importe de suscripción',
    loadComponent: () => import('./formulario/importe-suscripcion-formulario').then((m) => m.ImporteSuscripcionFormulario),
  },
];
