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
    path: 'archivos/nomenclador-odontologico',
    loadChildren: () =>
      import('./features/nomenclador-odontologico/nomenclador-odontologico.routes').then(
        (m) => m.NOMENCLADOR_ODONTOLOGICO_ROUTES,
      ),
  },
  { path: '**', redirectTo: '' },
];
