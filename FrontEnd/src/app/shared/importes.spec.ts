import { formatearImporte, formatearUnidades, importeParaEditar, leerImporte } from './importes';

describe('importes', () => {
  it('formatea en pesos con dos decimales', () => {
    expect(formatearImporte(1234.5).replace(/\s/g, ' ')).toBe('$ 1.234,50');
    expect(formatearImporte(null)).toBe('—');
  });

  it('lee importes con coma o punto decimal', () => {
    expect(leerImporte('1234,5')).toBe(1234.5);
    expect(leerImporte('1.234,50')).toBe(1234.5);
    expect(leerImporte('1234.50')).toBe(1234.5);
    expect(leerImporte('$ 400')).toBe(400);
    expect(leerImporte('  ')).toBeNull();
  });

  it('rechaza texto que no es un importe', () => {
    expect(leerImporte('abc')).toBeNaN();
    expect(leerImporte('-5')).toBeNaN();
    expect(leerImporte('1,23456')).toBeNaN();
  });

  it('prepara el importe para editarlo', () => {
    expect(importeParaEditar(1234.5)).toBe('1234,5');
    expect(importeParaEditar(null)).toBe('');
  });

  it('formatea unidades con hasta dos decimales', () => {
    expect(formatearUnidades(1234.5)).toBe('1.234,5');
    expect(formatearUnidades(658)).toBe('658');
    expect(formatearUnidades(null)).toBe('—');
  });
});

