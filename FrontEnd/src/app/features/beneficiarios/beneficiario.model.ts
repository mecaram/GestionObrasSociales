import { FiltroOrden } from '../../shared/orden/orden-listado';

export interface Beneficiario {
  idBeneficiario: number;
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
  /** Activo o Jubilado; null si no tiene dato. */
  modalidad: string | null;
  titular: boolean | null;
  /** Adherido a la obra social. */
  obraSocial: boolean;
  /** Adherido al sindicato. */
  sindicato: boolean;
  /** Adherido al panteón. */
  panteon: boolean;
  /** Solo en el listado: otro beneficiario tiene el mismo documento. */
  documentoRepetido?: boolean;
  /** Solo en el listado: otro beneficiario tiene el mismo apellido y nombres. */
  nombreRepetido?: boolean;
}

/** Datos editables (alta y modificación). */
export interface BeneficiarioDatos {
  nroDoc: string;
  nombre: string;
  tipoDoc: string | null;
  tipoBeneficiario: number;
  fechaNacimiento: string | null;
  telefonoFijo: string | null;
  telefonoCelular: string | null;
  correoElectronico: string | null;
  modalidad: string | null;
  titular: boolean | null;
  obraSocial: boolean;
  sindicato: boolean;
  panteon: boolean;
}

export interface FiltroBeneficiarios extends FiltroOrden {
  busqueda?: string;
  tipo?: number | null;
  /** Solo adheridos. Si se piden varios, a todos. */
  obraSocial?: boolean;
  sindicato?: boolean;
  panteon?: boolean;
  /** Solo beneficiarios con documento o apellido y nombres repetidos. */
  repetidos?: boolean;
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

/** Modalidades de beneficiario que se pueden elegir (se guardan tal cual en ModalidadBeneficiario). */
export const MODALIDADES_BENEFICIARIO = ['Activo', 'Jubilado'] as const;
