import { Routes } from '@angular/router';

export const CUENTAS_ROUTES: Routes = [
  {
    path: '',
    title: 'Cuentas',
    loadComponent: () => import('./listado/cuentas-listado').then((m) => m.CuentasListado),
  },
  {
    path: 'nueva',
    title: 'Nueva cuenta',
    loadComponent: () => import('./formulario/cuenta-formulario').then((m) => m.CuentaFormulario),
  },
  {
    path: ':idCuenta',
    title: 'Cuenta',
    loadComponent: () => import('./detalle/cuenta-detalle').then((m) => m.CuentaDetalle),
  },
  {
    path: ':idCuenta/editar',
    title: 'Modificar cuenta',
    loadComponent: () => import('./formulario/cuenta-formulario').then((m) => m.CuentaFormulario),
  },
];
