import { tieneLetras } from './buscador-sugerencias';

describe('tieneLetras', () => {
  it('considera número un DNI o código, aunque tenga puntos o espacios', () => {
    expect(tieneLetras('50536642')).toBe(false);
    expect(tieneLetras('50.536.642')).toBe(false);
    expect(tieneLetras(' 420101 ')).toBe(false);
    expect(tieneLetras('')).toBe(false);
    expect(tieneLetras(null)).toBe(false);
  });

  it('considera nombre cualquier texto con letras', () => {
    expect(tieneLetras('brown alma')).toBe(true);
    expect(tieneLetras('Muñoz')).toBe(true);
    expect(tieneLetras('eco 2')).toBe(true);
  });
});
