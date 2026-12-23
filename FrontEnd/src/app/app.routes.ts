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
    path: 'archivos/consultorios',
    loadChildren: () => import('./features/consultorios/consultorios.routes').then((m) => m.CONSULTORIOS_ROUTES),
  },
  {
    path: 'archivos/servicios',
    loadChildren: () => import('./features/servicios/servicios.routes').then((m) => m.SERVICIOS_ROUTES),
  },
  {
    path: 'archivos/localidades',
    loadChildren: () => import('./features/localidades/localidades.routes').then((m) => m.LOCALIDADES_ROUTES),
  },
  {
    path: 'archivos/cuentas',
    loadChildren: () => import('./features/cuentas/cuentas.routes').then((m) => m.CUENTAS_ROUTES),
  },
  {
    path: 'archivos/bancos',
    loadChildren: () => import('./features/bancos/bancos.routes').then((m) => m.BANCOS_ROUTES),
  },
  {
    path: 'archivos/empresas',
    loadChildren: () => import('./features/empresas/empresas.routes').then((m) => m.EMPRESAS_ROUTES),
  },
  {
    path: 'archivos/proveedores',
    loadChildren: () => import('./features/proveedores/proveedores.routes').then((m) => m.PROVEEDORES_ROUTES),
  },
  {
    path: 'archivos/familiares',
    loadChildren: () => import('./features/familiares/familiares.routes').then((m) => m.FAMILIARES_ROUTES),
  },
  {
    path: 'archivos/importes-suscripciones',
    loadChildren: () => import('./features/importes-suscripciones/importes-suscripciones.routes').then((m) => m.IMPORTES_SUSCRIPCIONES_ROUTES),
  },
  {
    path: 'archivos/gastos-compartidos',
    loadChildren: () =>
      import('./features/gastos-compartidos/gastos-compartidos.routes').then((m) => m.GASTOS_COMPARTIDOS_ROUTES),
  },
  {
    path: 'procesos/cobranzas-suscripciones',
    loadChildren: () =>
      import('./features/cobranzas-suscripciones/cobranzas-suscripciones.routes').then((m) => m.COBRANZAS_SUSCRIPCIONES_ROUTES),
  },
  {
    path: 'procesos/cierres',
    loadChildren: () => import('./features/cierres/cierres.routes').then((m) => m.CIERRES_ROUTES),
  },
  {
    path: 'procesos/liquidaciones',
    loadChildren: () => import('./features/liquidaciones/liquidaciones.routes').then((m) => m.LIQUIDACIONES_ROUTES),
  },
];
