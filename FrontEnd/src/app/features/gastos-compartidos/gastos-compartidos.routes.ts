import { Routes } from '@angular/router';

export const GASTOS_COMPARTIDOS_ROUTES: Routes = [
  {
    path: '',
    title: 'Gastos compartidos',
    loadComponent: () => import('./listado/gastos-compartidos-listado').then((m) => m.GastosCompartidosListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo gasto compartido',
    loadComponent: () => import('./formulario/gasto-compartido-formulario').then((m) => m.GastoCompartidoFormulario),
  },
  {
    path: ':idGastoCompartido',
    title: 'Gasto compartido',
    loadComponent: () => import('./detalle/gasto-compartido-detalle').then((m) => m.GastoCompartidoDetalle),
  },
  {
    path: ':idGastoCompartido/editar',
    title: 'Modificar gasto compartido',
    loadComponent: () => import('./formulario/gasto-compartido-formulario').then((m) => m.GastoCompartidoFormulario),
  },
];
