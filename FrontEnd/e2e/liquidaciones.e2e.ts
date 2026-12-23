import { expect, test } from '@playwright/test';
import { simularApi } from './api-simulada';

test.describe('Liquidaciones', () => {
  test('un detalle de un cierre cerrado no se puede modificar ni eliminar', async ({ page }) => {
    const renglon = { idRenglon: 1, idLiquidacion: 5, fecha: '2026-12-01', nroDoc: '30111222', beneficiario: 'Prueba Ana', idCodigo: '10', practica: 'Consulta', tipoPrestacion: 'AMBULATORIO', tipoCalculo: 1, cantidad: 1, valorUnitario: 50, importe: 50, idMedico: 1, medico: 'Médico', nroComprobante: null, comprobanteParcial: false, reintegrado: null, idMetodoPago: null, metodoPago: null, cierreCerrado: true, nroOrden: 1 };
    await simularApi(page, [
      { metodo: 'GET', ruta: '/liquidaciones/5', responder: { body: { idLiquidacion: 5, titulo: 'Diciembre/2026', periodoMes: 12, periodoAnio: 2026, idPrestador: 1, prestador: 'Prestador', fechaLiquidacion: '2026-12-01', cantidadRenglones: 2, total: 100 } } },
      { metodo: 'GET', ruta: '/liquidaciones/5/renglones', responder: { body: [renglon, { ...renglon, idRenglon: 2, beneficiario: 'Prueba Beto', cierreCerrado: false, nroOrden: 2 }] } },
    ]);
    await page.goto('/procesos/liquidaciones/5');
    const cerrado = page.locator('tbody tr', { hasText: 'Prueba Ana' });
    const abierto = page.locator('tbody tr', { hasText: 'Prueba Beto' });
    await expect(cerrado).toContainText('Cerrado');
    await expect(cerrado.getByTitle('Modificar detalle')).toHaveCount(0);
    await expect(cerrado.getByTitle('Eliminar detalle')).toHaveCount(0);
    await expect(abierto.getByTitle('Modificar detalle')).toBeVisible();
    await expect(abierto.getByTitle('Eliminar detalle')).toBeVisible();
  });

  test('al agregar un detalle avisa si no hay un cierre activo', async ({ page }) => {
    await simularApi(page, [
      { metodo: 'GET', ruta: '/liquidaciones/5', responder: { body: { idLiquidacion: 5, titulo: 'Diciembre/2026', periodoMes: 12, periodoAnio: 2026, idPrestador: 1, prestador: 'Prestador', fechaLiquidacion: '2026-12-01', cantidadRenglones: 0, total: 0 } } },
      { metodo: 'GET', ruta: '/liquidaciones/5/renglones', responder: { body: [] } },
      { metodo: 'GET', ruta: '/cierres/activo', responder: { status: 409, body: { title: 'Sin cierre activo', detail: 'No hay un cierre activo.' } } },
    ]);
    await page.goto('/procesos/liquidaciones/5');
    await page.getByRole('button', { name: 'Agregar detalle' }).first().click();
    await expect(page.getByRole('alert')).toContainText('No hay un cierre activo. Sin un cierre activo no se pueden agregar detalles.');
  });
});
