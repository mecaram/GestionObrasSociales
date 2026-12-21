import { Routes } from '@angular/router';

export const PROVEEDORES_ROUTES: Routes = [
  {
    path: '',
    title: 'Proveedores',
    loadComponent: () => import('./listado/proveedores-listado').then((m) => m.ProveedoresListado),
  },
  {
    path: 'nuevo',
    title: 'Nuevo proveedor',
    loadComponent: () => import('./formulario/proveedor-formulario').then((m) => m.ProveedorFormulario),
  },
  {
    path: ':idProveedor',
    title: 'Proveedor',
    loadComponent: () => import('./detalle/proveedor-detalle').then((m) => m.ProveedorDetalle),
  },
  {
    path: ':idProveedor/editar',
    title: 'Modificar proveedor',
    loadComponent: () => import('./formulario/proveedor-formulario').then((m) => m.ProveedorFormulario),
  },
];
