import { FiltroOrden } from '../../shared/orden/orden-listado';

/**
 * Vínculo familiar entre dos beneficiarios: idBeneficiario es del que depende e idFamiliar
 * el beneficiario que es su familiar. Nombres y documentos son null si el beneficiario no existe.
 */
export interface Familiar {
  id: number;
  idBeneficiario: number | null;
  beneficiario: string | null;
  beneficiarioNroDoc: string | null;
  idFamiliar: number;
  familiar: string | null;
  familiarNroDoc: string | null;
  /** yyyy-MM-dd */
  familiarFechaNacimiento: string | null;
  parentesco: string | null;
}

export interface FamiliarDatos {
  idBeneficiario: number;
  idFamiliar: number;
  parentesco: string | null;
}

export interface FiltroFamiliares extends FiltroOrden {
  busqueda?: string;
  idBeneficiario?: number | null;
  pagina: number;
  tamanioPagina: number;
}

/** Parentescos que se sugieren siempre (el campo es de texto libre). */
export const PARENTESCOS_SUGERIDOS = ['Cónyuge', 'Concubino/a', 'Hijo/a', 'Padre', 'Madre', 'Hermano/a', 'Nieto/a', 'Otro'];

/** Persona para mostrar: "Pérez Juan (DNI 12345678)", o "Inexistente (código 5)". */
export function describirPersona(id: number | null, nombre: string | null, nroDoc: string | null): string {
  if (id === null) {
    return '—';
  }
  if (nombre === null && nroDoc === null) {
    return `Inexistente (código ${id})`;
  }
  return `${nombre ?? 'Sin nombre'}${nroDoc ? ` (DNI ${nroDoc})` : ''}`;
}
