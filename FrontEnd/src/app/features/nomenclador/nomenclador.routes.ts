import { Routes } from '@angular/router';

export const NOMENCLADOR_ROUTES: Routes = [
  {
    path: '',
    title: 'Nomenclador',
    loadComponent: () => import('./listado/nomenclador-listado').then((m) => m.NomencladorListado),
  },
  {
    path: 'nueva',
    title: 'Nueva práctica',
    loadComponent: () => import('./formulario/practica-formulario').then((m) => m.PracticaFormulario),
  },
  {
    path: ':idPractica',
    title: 'Práctica',
    loadComponent: () => import('./detalle/practica-detalle').then((m) => m.PracticaDetalle),
  },
  {
    path: ':idPractica/editar',
    title: 'Modificar práctica',
    loadComponent: () => import('./formulario/practica-formulario').then((m) => m.PracticaFormulario),
  },
];
