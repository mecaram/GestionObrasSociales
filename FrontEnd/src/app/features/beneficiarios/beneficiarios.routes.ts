import { Routes } from '@angular/router';

export const BENEFICIARIOS_ROUTES: Routes = [
  {
    path: '',
    title: 'Beneficiarios',
    loadComponent: () => import('./listado/beneficiarios-listado').then((m) => m.BeneficiariosListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo beneficiario',
    loadComponent: () => import('./formulario/beneficiario-formulario').then((m) => m.BeneficiarioFormulario),
  },
  {
    path: ':nroDoc',
    title: 'Beneficiario',
    loadComponent: () => import('./detalle/beneficiario-detalle').then((m) => m.BeneficiarioDetalle),
  },
  {
    path: ':nroDoc/editar',
    title: 'Modificar beneficiario',
    loadComponent: () => import('./formulario/beneficiario-formulario').then((m) => m.BeneficiarioFormulario),
  },
];
