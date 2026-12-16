import { Routes } from '@angular/router';

export const ESPECIALIDADES_ROUTES: Routes = [
  {
    path: '',
    title: 'Especialidades',
    loadComponent: () => import('./listado/especialidades-listado').then((m) => m.EspecialidadesListado),
  },
  {
    path: 'nueva',
    title: 'Nueva especialidad',
    loadComponent: () => import('./formulario/especialidad-formulario').then((m) => m.EspecialidadFormulario),
  },
  {
    path: ':idEspecialidad',
    title: 'Especialidad',
    loadComponent: () => import('./detalle/especialidad-detalle').then((m) => m.EspecialidadDetalle),
  },
  {
    path: ':idEspecialidad/editar',
    title: 'Modificar especialidad',
    loadComponent: () => import('./formulario/especialidad-formulario').then((m) => m.EspecialidadFormulario),
  },
];
