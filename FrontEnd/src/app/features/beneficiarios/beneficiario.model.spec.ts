import { formatearFecha } from './beneficiario.model';

describe('formatearFecha', () => {
  it('convierte yyyy-MM-dd a dd/MM/yyyy sin corrimientos de zona horaria', () => {
    expect(formatearFecha('1990-01-01')).toBe('01/01/1990');
  });

  it('devuelve vacío si no hay fecha', () => {
    expect(formatearFecha(null)).toBe('');
  });
});
