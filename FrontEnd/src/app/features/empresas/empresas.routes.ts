import { Routes } from '@angular/router';

export const EMPRESAS_ROUTES: Routes = [
  {
    path: '',
    title: 'Empresas',
    loadComponent: () => import('./listado/empresas-listado').then((m) => m.EmpresasListado),
  },
  {
    path: 'nueva',
    title: 'Nueva empresa',
    loadComponent: () => import('./formulario/empresa-formulario').then((m) => m.EmpresaFormulario),
  },
  {
    path: ':idEmpresa',
    title: 'Empresa',
    loadComponent: () => import('./detalle/empresa-detalle').then((m) => m.EmpresaDetalle),
  },
  {
    path: ':idEmpresa/editar',
    title: 'Modificar empresa',
    loadComponent: () => import('./formulario/empresa-formulario').then((m) => m.EmpresaFormulario),
  },
];
