export interface Localidad {
  idLocalidad: number;
  nombre: string | null;
}

export interface LocalidadDatos {
  nombre: string;
}

export interface FiltroLocalidades {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
