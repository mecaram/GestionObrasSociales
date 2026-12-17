import { formatearFecha, hoy } from './fechas';

describe('formatearFecha', () => {
  it('muestra día/mes/año', () => {
    expect(formatearFecha('2026-11-24')).toBe('24/11/2026');
    expect(formatearFecha('2026-01-05T00:00:00')).toBe('05/01/2026');
  });

  it('muestra un guion si no hay fecha', () => {
    expect(formatearFecha(null)).toBe('—');
    expect(formatearFecha('')).toBe('—');
  });
});

describe('hoy', () => {
  it('devuelve la fecha local en formato año-mes-día', () => {
    const d = new Date();
    expect(hoy()).toBe(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
  });
});
