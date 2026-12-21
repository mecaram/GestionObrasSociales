import { FormControl } from '@angular/forms';
import { validarImportePositivo } from './validadores';

describe('validarImportePositivo', () => {
  const validar = (texto: string) => validarImportePositivo(new FormControl(texto, { nonNullable: true }));

  it('acepta vacío e importes mayores que cero', () => {
    expect(validar('')).toBeNull();
    expect(validar('40000,50')).toBeNull();
    expect(validar('0,01')).toBeNull();
  });

  it('rechaza cero con mayorQueCero', () => {
    expect(validar('0')).toEqual({ mayorQueCero: true });
    expect(validar('0,00')).toEqual({ mayorQueCero: true });
  });

  it('rechaza textos que no son importes', () => {
    expect(validar('abc')).toEqual({ importe: true });
    expect(validar('-5')).toEqual({ importe: true });
  });
});
