import { formatearFechaHora } from './practica-odontologica.model';

describe('formatearFechaHora', () => {
  it('convierte la fecha y hora ISO a dd/MM/yyyy HH:mm', () => {
    expect(formatearFechaHora('2021-02-03T11:56:39.29')).toBe('03/02/2021 11:56');
  });

  it('acepta una fecha sin hora y una fecha vacía', () => {
    expect(formatearFechaHora('2021-02-03')).toBe('03/02/2021');
    expect(formatearFechaHora(null)).toBe('');
  });
});
