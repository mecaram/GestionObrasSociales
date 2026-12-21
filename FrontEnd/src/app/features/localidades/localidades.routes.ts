import { Routes } from '@angular/router';

export const LOCALIDADES_ROUTES: Routes = [
  {
    path: '',
    title: 'Localidades',
    loadComponent: () => import('./listado/localidades-listado').then((m) => m.LocalidadesListado),
  },
  {
    path: 'nuevo',
    title: 'Nueva localidad',
    loadComponent: () => import('./formulario/localidad-formulario').then((m) => m.LocalidadFormulario),
  },
  {
    path: ':idLocalidad',
    title: 'Localidad',
    loadComponent: () => import('./detalle/localidad-detalle').then((m) => m.LocalidadDetalle),
  },
  {
    path: ':idLocalidad/editar',
    title: 'Modificar localidad',
    loadComponent: () => import('./formulario/localidad-formulario').then((m) => m.LocalidadFormulario),
  },
];
