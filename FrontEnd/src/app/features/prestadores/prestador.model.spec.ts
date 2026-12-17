import { normalizarCuit } from './prestador.model';

describe('normalizarCuit', () => {
  it('acepta un CUIT válido con o sin guiones y lo devuelve con guiones', () => {
    expect(normalizarCuit('30-54229332-9')).toBe('30-54229332-9');
    expect(normalizarCuit('30542293329')).toBe('30-54229332-9');
    expect(normalizarCuit(' 30.54229332.9 ')).toBe('30-54229332-9');
  });

  it('rechaza un dígito verificador incorrecto', () => {
    expect(normalizarCuit('30-54229332-8')).toBeNull();
  });

  it('rechaza largos incorrectos, letras o vacío', () => {
    expect(normalizarCuit('3054229332')).toBeNull();
    expect(normalizarCuit('30-5422933A-9')).toBeNull();
    expect(normalizarCuit('')).toBeNull();
    expect(normalizarCuit(null)).toBeNull();
  });
});
