import { Routes } from '@angular/router';

export const FAMILIARES_ROUTES: Routes = [
  {
    path: '',
    title: 'Familiares',
    loadComponent: () => import('./listado/familiares-listado').then((m) => m.FamiliaresListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo familiar',
    loadComponent: () => import('./formulario/familiar-formulario').then((m) => m.FamiliarFormulario),
  },
  {
    path: ':id',
    title: 'Familiar',
    loadComponent: () => import('./detalle/familiar-detalle').then((m) => m.FamiliarDetalle),
  },
  {
    path: ':id/editar',
    title: 'Modificar familiar',
    loadComponent: () => import('./formulario/familiar-formulario').then((m) => m.FamiliarFormulario),
  },
];
