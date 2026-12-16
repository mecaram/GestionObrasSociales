import { HttpErrorResponse } from '@angular/common/http';
import { mensajeDeError } from './errores';

describe('mensajeDeError', () => {
  it('avisa cuando la API no responde', () => {
    const error = new HttpErrorResponse({ status: 0 });
    expect(mensajeDeError(error)).toContain('No se pudo conectar con la API');
  });

  it('une los errores de validación', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { title: 'Validación', errors: { Nombre: ['El nombre es obligatorio.'], NroDoc: ['Documento inválido.'] } },
    });
    expect(mensajeDeError(error)).toBe('El nombre es obligatorio. Documento inválido.');
  });

  it('usa el detalle de ProblemDetails', () => {
    const error = new HttpErrorResponse({ status: 409, error: { title: 'Conflicto', detail: 'Tiene movimientos.' } });
    expect(mensajeDeError(error)).toBe('Tiene movimientos.');
  });

  it('da un mensaje genérico para errores del servidor sin cuerpo', () => {
    expect(mensajeDeError(new HttpErrorResponse({ status: 500 }))).toContain('Error en el servidor');
  });

  it('devuelve el mensaje por defecto para errores que no son HTTP', () => {
    expect(mensajeDeError(new Error('x'), 'Por defecto')).toBe('Por defecto');
  });
});
