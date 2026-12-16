import { Routes } from '@angular/router';

export const CATEGORIAS_ROUTES: Routes = [
  {
    path: '',
    title: 'Categorías',
    loadComponent: () => import('./listado/categorias-listado').then((m) => m.CategoriasListado),
  },
  {
    path: 'nueva',
    title: 'Nueva categoría',
    loadComponent: () => import('./formulario/categoria-formulario').then((m) => m.CategoriaFormulario),
  },
  {
    path: ':idCategoria',
    title: 'Categoría',
    loadComponent: () => import('./detalle/categoria-detalle').then((m) => m.CategoriaDetalle),
  },
  {
    path: ':idCategoria/editar',
    title: 'Modificar categoría',
    loadComponent: () => import('./formulario/categoria-formulario').then((m) => m.CategoriaFormulario),
  },
];
