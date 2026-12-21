import { Routes } from '@angular/router';

export const BANCOS_ROUTES: Routes = [
  {
    path: '',
    title: 'Bancos',
    loadComponent: () => import('./listado/bancos-listado').then((m) => m.BancosListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo banco',
    loadComponent: () => import('./formulario/banco-formulario').then((m) => m.BancoFormulario),
  },
  {
    path: ':idBanco',
    title: 'Banco',
    loadComponent: () => import('./detalle/banco-detalle').then((m) => m.BancoDetalle),
  },
  {
    path: ':idBanco/editar',
    title: 'Modificar banco',
    loadComponent: () => import('./formulario/banco-formulario').then((m) => m.BancoFormulario),
  },
];
