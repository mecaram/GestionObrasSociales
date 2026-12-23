import { Routes } from '@angular/router';

export const COBRANZAS_SUSCRIPCIONES_ROUTES: Routes = [
  {
    path: '',
    title: 'Cobranzas de suscripciones',
    loadComponent: () => import('./listado/cobranzas-suscripciones-listado').then((m) => m.CobranzasSuscripcionesListado),
  },
  {
    path: 'nuevo',
    title: 'Nueva cobranza',
    loadComponent: () => import('./formulario/cobranza-suscripcion-formulario').then((m) => m.CobranzaSuscripcionFormulario),
  },
  {
    path: ':id',
    title: 'Cobranza de suscripción',
    loadComponent: () => import('./detalle/cobranza-suscripcion-detalle').then((m) => m.CobranzaSuscripcionDetalle),
  },
  {
    path: ':id/editar',
    title: 'Modificar cobranza',
    loadComponent: () => import('./formulario/cobranza-suscripcion-formulario').then((m) => m.CobranzaSuscripcionFormulario),
  },
];
