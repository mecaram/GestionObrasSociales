export interface Beneficiario {
  nroDoc: string;
  tipoDoc: string | null;
  nombre: string | null;
  tipoBeneficiario: number | null;
  tipoBeneficiarioDescripcion: string | null;
  /** Formato ISO yyyy-MM-dd. */
  fechaNacimiento: string | null;
  telefonoFijo: string | null;
  telefonoCelular: string | null;
  correoElectronico: string | null;
  modalidad: string | null;
  titular: boolean | null;
}

/** Datos editables (alta y modificación). */
export interface BeneficiarioDatos {
  nombre: string;
  tipoDoc: string | null;
  tipoBeneficiario: number;
  fechaNacimiento: string | null;
  telefonoFijo: string | null;
  telefonoCelular: string | null;
  correoElectronico: string | null;
  modalidad: string | null;
  titular: boolean | null;
}

export interface BeneficiarioCrear extends BeneficiarioDatos {
  nroDoc: string;
}


export interface FiltroBeneficiarios {
  busqueda?: string;
  tipo?: number | null;
  pagina: number;
  tamanioPagina: number;
}

export const TIPOS_BENEFICIARIO = [
  { valor: 1, descripcion: 'Directo' },
  { valor: 2, descripcion: 'No Directo' },
] as const;

/** yyyy-MM-dd → dd/MM/yyyy, sin pasar por Date para evitar corrimientos de zona horaria. */
export function formatearFecha(iso: string | null): string {
  if (!iso) {
    return '';
  }
  const [anio, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${anio}`;
}
