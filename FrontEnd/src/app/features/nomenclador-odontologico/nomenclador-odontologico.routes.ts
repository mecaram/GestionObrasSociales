import { Routes } from '@angular/router';

export const NOMENCLADOR_ODONTOLOGICO_ROUTES: Routes = [
  {
    path: '',
    title: 'Nomenclador odontológico',
    loadComponent: () =>
      import('./listado/nomenclador-odontologico-listado').then((m) => m.NomencladorOdontologicoListado),
  },
  {
    path: 'nueva',
    title: 'Nueva práctica odontológica',
    loadComponent: () =>
      import('./formulario/practica-odontologica-formulario').then((m) => m.PracticaOdontologicaFormulario),
  },
  {
    path: ':idPractica',
    title: 'Práctica odontológica',
    loadComponent: () => import('./detalle/practica-odontologica-detalle').then((m) => m.PracticaOdontologicaDetalle),
  },
  {
    path: ':idPractica/editar',
    title: 'Modificar práctica odontológica',
    loadComponent: () =>
      import('./formulario/practica-odontologica-formulario').then((m) => m.PracticaOdontologicaFormulario),
  },
];
