import { Routes } from '@angular/router';

export const CIERRES_ROUTES: Routes = [
  {
    path: '',
    title: 'Cierres',
    loadComponent: () => import('./listado/cierres-listado').then((m) => m.CierresListado),
  },
];
