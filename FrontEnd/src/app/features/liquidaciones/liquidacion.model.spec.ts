import { descripcionTipoPrestacion, nombrePeriodo } from './liquidacion.model';

describe('nombrePeriodo', () => {
  it('arma mes y año', () => {
    expect(nombrePeriodo(11, 2026)).toBe('Noviembre 2026');
  });

  it('tolera datos faltantes o fuera de rango', () => {
    expect(nombrePeriodo(null, 2026)).toBe('2026');
    expect(nombrePeriodo(13, 2026)).toBe('2026');
    expect(nombrePeriodo(null, null)).toBe('—');
  });
});

describe('descripcionTipoPrestacion', () => {
  it('muestra el tipo con tilde y respeta valores desconocidos', () => {
    expect(descripcionTipoPrestacion('INTERNACION')).toBe('Internación');
    expect(descripcionTipoPrestacion('OTRO')).toBe('OTRO');
    expect(descripcionTipoPrestacion(null)).toBe('—');
  });
});
