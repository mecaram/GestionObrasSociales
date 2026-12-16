/** Práctica del nomenclador médico. Honorarios y gastos son unidades, no pesos. */
export interface Practica {
  idPractica: number;
  codigo: string | null;
  nombre: string | null;
  idGrupo: number | null;
  /** null si el grupo no existe en la tabla de grupos. */
  grupo: string | null;
  honorarios: number | null;
  gastos: number | null;
  /** Otra práctica tiene el mismo código (dato heredado de la base). */
  codigoRepetido: boolean;
}

export interface PracticaDatos {
  codigo: string;
  nombre: string;
  idGrupo: number;
  honorarios: number | null;
  gastos: number | null;
}

export interface FiltroNomenclador {
  busqueda?: string;
  idGrupo?: number | null;
  soloRepetidos?: boolean;
  pagina: number;
  tamanioPagina: number;
}
