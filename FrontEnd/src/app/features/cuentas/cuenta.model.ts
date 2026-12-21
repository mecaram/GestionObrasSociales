export interface Cuenta {
  idCuenta: number;
  cuenta: string | null;
  grupo: string | null;
}

export interface CuentaDatos {
  cuenta: string;
  /** null si no tiene. */
  grupo: string | null;
}

export interface FiltroCuentas {
  busqueda?: string;
  grupo?: string;
  pagina: number;
  tamanioPagina: number;
}

/** Texto de una cuenta para listas: "Cuenta (Grupo)". */
export function describirCuenta(c: Pick<Cuenta, 'cuenta' | 'grupo'>): string {
  return c.grupo ? `${c.cuenta ?? ''} (${c.grupo})` : (c.cuenta ?? '');
}
