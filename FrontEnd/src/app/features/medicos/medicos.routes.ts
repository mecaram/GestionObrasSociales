import { Routes } from '@angular/router';

export const MEDICOS_ROUTES: Routes = [
  {
    path: '',
    title: 'Médicos',
    loadComponent: () => import('./listado/medicos-listado').then((m) => m.MedicosListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo médico',
    loadComponent: () => import('./formulario/medico-formulario').then((m) => m.MedicoFormulario),
  },
  {
    path: ':idMedico',
    title: 'Médico',
    loadComponent: () => import('./detalle/medico-detalle').then((m) => m.MedicoDetalle),
  },
  {
    path: ':idMedico/editar',
    title: 'Modificar médico',
    loadComponent: () => import('./formulario/medico-formulario').then((m) => m.MedicoFormulario),
  },
];
