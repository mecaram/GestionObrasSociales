import { Routes } from '@angular/router';

export const SERVICIOS_ROUTES: Routes = [
  {
    path: '',
    title: 'Servicios',
    loadComponent: () => import('./listado/servicios-listado').then((m) => m.ServiciosListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo servicio',
    loadComponent: () => import('./formulario/servicio-formulario').then((m) => m.ServicioFormulario),
  },
  {
    path: ':idServicio',
    title: 'Servicio',
    loadComponent: () => import('./detalle/servicio-detalle').then((m) => m.ServicioDetalle),
  },
  {
    path: ':idServicio/editar',
    title: 'Modificar servicio',
    loadComponent: () => import('./formulario/servicio-formulario').then((m) => m.ServicioFormulario),
  },
];
