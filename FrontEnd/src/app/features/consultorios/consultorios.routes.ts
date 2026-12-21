import { Routes } from '@angular/router';

export const CONSULTORIOS_ROUTES: Routes = [
  {
    path: '',
    title: 'Consultorios',
    loadComponent: () => import('./listado/consultorios-listado').then((m) => m.ConsultoriosListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo consultorio',
    loadComponent: () => import('./formulario/consultorio-formulario').then((m) => m.ConsultorioFormulario),
  },
  {
    path: ':idConsultorio',
    title: 'Consultorio',
    loadComponent: () => import('./detalle/consultorio-detalle').then((m) => m.ConsultorioDetalle),
  },
  {
    path: ':idConsultorio/editar',
    title: 'Modificar consultorio',
    loadComponent: () => import('./formulario/consultorio-formulario').then((m) => m.ConsultorioFormulario),
  },
];
