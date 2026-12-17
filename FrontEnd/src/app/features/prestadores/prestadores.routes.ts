import { Routes } from '@angular/router';

export const PRESTADORES_ROUTES: Routes = [
  {
    path: '',
    title: 'Prestadores',
    loadComponent: () => import('./listado/prestadores-listado').then((m) => m.PrestadoresListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo prestador',
    loadComponent: () => import('./formulario/prestador-formulario').then((m) => m.PrestadorFormulario),
  },
  {
    path: ':idPrestador',
    title: 'Prestador',
    loadComponent: () => import('./detalle/prestador-detalle').then((m) => m.PrestadorDetalle),
  },
  {
    path: ':idPrestador/editar',
    title: 'Modificar prestador',
    loadComponent: () => import('./formulario/prestador-formulario').then((m) => m.PrestadorFormulario),
  },
];
