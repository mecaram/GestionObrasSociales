import { HttpErrorResponse } from '@angular/common/http';

/** Convierte un error HTTP (ProblemDetails de la API) en un mensaje para el usuario. */
export function mensajeDeError(error: unknown, porDefecto = 'Ocurrió un error inesperado.'): string {
  if (!(error instanceof HttpErrorResponse)) {
    return porDefecto;
  }

  if (error.status === 0) {
    return 'No se pudo conectar con la API. Verificá que el backend esté en ejecución.';
  }

  const cuerpo = error.error as { title?: string; detail?: string; errors?: Record<string, string[]> } | null;
  if (cuerpo && typeof cuerpo === 'object') {
    const validaciones = cuerpo.errors ? Object.values(cuerpo.errors).flat() : [];
    if (validaciones.length > 0) {
      return validaciones.join(' ');
    }
    if (cuerpo.detail) {
      return cuerpo.detail;
    }
    if (cuerpo.title) {
      return cuerpo.title;
    }
  }

  return error.status >= 500 ? 'Error en el servidor. Intentá nuevamente más tarde.' : porDefecto;
}
