export interface Consultorio {
  idConsultorio: number;
  consultorio: string | null;
  profesional: string | null;
  importe: number | null;
}

export interface ConsultorioDatos {
  consultorio: string;
  /** null si no tiene. */
  profesional: string | null;
  /** null si no tiene. */
  importe: number | null;
}

export interface FiltroConsultorios {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
