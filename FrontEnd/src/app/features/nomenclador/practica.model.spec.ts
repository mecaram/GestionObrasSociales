import { descripcionTipoPractica } from './practica.model';

describe('descripcionTipoPractica', () => {
  it('muestra el tipo con tilde', () => {
    expect(descripcionTipoPractica('Medica')).toBe('Médica');
    expect(descripcionTipoPractica('Odontologica')).toBe('Odontológica');
  });

  it('muestra un valor desconocido tal cual y vacío si no hay tipo', () => {
    expect(descripcionTipoPractica('Otra')).toBe('Otra');
    expect(descripcionTipoPractica(null)).toBe('');
  });
});
