import { Routes } from '@angular/router';

export const METODOS_PAGO_ROUTES: Routes = [
  {
    path: '',
    title: 'Métodos de pago',
    loadComponent: () => import('./listado/metodos-de-pago-listado').then((m) => m.MetodosPagoListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo método de pago',
    loadComponent: () => import('./formulario/metodo-pago-formulario').then((m) => m.MetodoPagoFormulario),
  },
  {
    path: ':idMetodoPago',
    title: 'Método de pago',
    loadComponent: () => import('./detalle/metodo-pago-detalle').then((m) => m.MetodoPagoDetalle),
  },
  {
    path: ':idMetodoPago/editar',
    title: 'Modificar método de pago',
    loadComponent: () => import('./formulario/metodo-pago-formulario').then((m) => m.MetodoPagoFormulario),
  },
];
