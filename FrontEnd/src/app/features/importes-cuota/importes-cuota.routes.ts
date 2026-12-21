import { Routes } from '@angular/router';

export const IMPORTES_CUOTA_ROUTES: Routes = [
  {
    path: '',
    title: 'Importes de cuota',
    loadComponent: () => import('./listado/importes-cuota-listado').then((m) => m.ImportesCuotaListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo importe de cuota',
    loadComponent: () => import('./formulario/importe-cuota-formulario').then((m) => m.ImporteCuotaFormulario),
  },
  {
    path: ':idImporteCuota',
    title: 'Importe de cuota',
    loadComponent: () => import('./detalle/importe-cuota-detalle').then((m) => m.ImporteCuotaDetalle),
  },
  {
    path: ':idImporteCuota/editar',
    title: 'Modificar importe de cuota',
    loadComponent: () => import('./formulario/importe-cuota-formulario').then((m) => m.ImporteCuotaFormulario),
  },
];
