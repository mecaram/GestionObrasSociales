import { Routes } from '@angular/router';

export const GRUPOS_ROUTES: Routes = [
  {
    path: '',
    title: 'Grupos',
    loadComponent: () => import('./listado/grupos-listado').then((m) => m.GruposListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo grupo',
    loadComponent: () => import('./formulario/grupo-formulario').then((m) => m.GrupoFormulario),
  },
  {
    path: ':idGrupo',
    title: 'Grupo',
    loadComponent: () => import('./detalle/grupo-detalle').then((m) => m.GrupoDetalle),
  },
  {
    path: ':idGrupo/editar',
    title: 'Modificar grupo',
    loadComponent: () => import('./formulario/grupo-formulario').then((m) => m.GrupoFormulario),
  },
];
