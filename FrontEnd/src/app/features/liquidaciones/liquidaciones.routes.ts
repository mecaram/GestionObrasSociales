import { Routes } from '@angular/router';

export const LIQUIDACIONES_ROUTES: Routes = [
  {
    path: '',
    title: 'Liquidaciones',
    loadComponent: () => import('./listado/liquidaciones-listado').then((m) => m.LiquidacionesListado),
  },
  {
    path: 'nueva',
    title: 'Nueva liquidación',
    loadComponent: () => import('./formulario/liquidacion-formulario').then((m) => m.LiquidacionFormulario),
  },
  {
    path: ':idLiquidacion',
    title: 'Liquidación',
    loadComponent: () => import('./detalle/liquidacion-detalle').then((m) => m.LiquidacionDetalle),
  },
  {
    path: ':idLiquidacion/editar',
    title: 'Modificar liquidación',
    loadComponent: () => import('./formulario/liquidacion-formulario').then((m) => m.LiquidacionFormulario),
  },
];
