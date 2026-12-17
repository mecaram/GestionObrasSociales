import { Routes } from '@angular/router';
import { Home } from './features/home/home';

export const routes: Routes = [
  { path: '', component: Home, title: 'Inicio' },
  {
    path: 'archivos/beneficiarios',
    loadChildren: () => import('./features/beneficiarios/beneficiarios.routes').then((m) => m.BENEFICIARIOS_ROUTES),
  },
  {
    path: 'archivos/medicos',
    loadChildren: () => import('./features/medicos/medicos.routes').then((m) => m.MEDICOS_ROUTES),
  },
  {
    path: 'archivos/especialidades',
    loadChildren: () => import('./features/especialidades/especialidades.routes').then((m) => m.ESPECIALIDADES_ROUTES),
  },
  {
    path: 'archivos/grupos',
    loadChildren: () => import('./features/grupos/grupos.routes').then((m) => m.GRUPOS_ROUTES),
  },
  {
    path: 'archivos/nomenclador',
    loadChildren: () => import('./features/nomenclador/nomenclador.routes').then((m) => m.NOMENCLADOR_ROUTES),
  },
  {
    path: 'archivos/prestadores',
    loadChildren: () => import('./features/prestadores/prestadores.routes').then((m) => m.PRESTADORES_ROUTES),
  },
  {
    path: 'archivos/metodos-de-pago',
    loadChildren: () => import('./features/metodos-de-pago/metodos-de-pago.routes').then((m) => m.METODOS_PAGO_ROUTES),
  },
  {
    path: 'procesos/liquidaciones',
    loadChildren: () => import('./features/liquidaciones/liquidaciones.routes').then((m) => m.LIQUIDACIONES_ROUTES),
  },
];
