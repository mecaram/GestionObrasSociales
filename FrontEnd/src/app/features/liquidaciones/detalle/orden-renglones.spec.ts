import { Renglon } from '../liquidacion.model';
import { ordenarRenglones } from './orden-renglones';

const renglon = (idRenglon: number, datos: Partial<Renglon>): Renglon =>
  ({ idRenglon, fecha: null, beneficiario: null, practica: null, medico: null, valorUnitario: null, importe: 0, ...datos }) as Renglon;

describe('ordenarRenglones', () => {
  const lista = [
    renglon(1, { fecha: '2026-10-30', beneficiario: 'Genta Ricardo', valorUnitario: 40000, importe: 40000 }),
    renglon(2, { fecha: '2026-10-06', beneficiario: 'Álvarez Ana', valorUnitario: 20000, importe: 200000 }),
    renglon(3, { fecha: null, beneficiario: 'brown alma', valorUnitario: null, importe: 0 }),
  ];
  const ids = (r: Renglon[]) => r.map((x) => x.idRenglon);

  it('ordena por fecha y deja las vacías al final, también en descendente', () => {
    expect(ids(ordenarRenglones(lista, { campo: 'fecha', ascendente: true }))).toEqual([2, 1, 3]);
    expect(ids(ordenarRenglones(lista, { campo: 'fecha', ascendente: false }))).toEqual([1, 2, 3]);
  });

  it('ordena texto sin distinguir mayúsculas ni tildes', () => {
    expect(ids(ordenarRenglones(lista, { campo: 'beneficiario', ascendente: true }))).toEqual([2, 3, 1]);
  });

  it('ordena importes como números', () => {
    expect(ids(ordenarRenglones(lista, { campo: 'importe', ascendente: false }))).toEqual([2, 1, 3]);
    expect(ids(ordenarRenglones(lista, { campo: 'valorUnitario', ascendente: true }))).toEqual([2, 1, 3]);
  });

  it('no modifica la lista original', () => {
    ordenarRenglones(lista, { campo: 'importe', ascendente: true });
    expect(ids(lista)).toEqual([1, 2, 3]);
  });
});

describe('ordenarRenglones por orden de carga', () => {
  it('ordena por número de orden en los dos sentidos', () => {
    const lista = [3, 1, 2].map((n) => ({ idRenglon: n * 10, nroOrden: n, importe: 0 }) as Renglon);
    expect(ordenarRenglones(lista, { campo: 'nroOrden', ascendente: true }).map((r) => r.nroOrden)).toEqual([1, 2, 3]);
    expect(ordenarRenglones(lista, { campo: 'nroOrden', ascendente: false }).map((r) => r.nroOrden)).toEqual([3, 2, 1]);
  });
});
