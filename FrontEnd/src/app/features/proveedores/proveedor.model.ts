export interface Proveedor {
  idProveedor: number;
  nombre: string | null;
}

export interface ProveedorDatos {
  nombre: string;
}

export interface FiltroProveedores {
  busqueda?: string;
  pagina: number;
  tamanioPagina: number;
}
