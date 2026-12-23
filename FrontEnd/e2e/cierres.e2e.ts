import { expect, test } from '@playwright/test';
import { pagina, pedidosA, simularApi } from './api-simulada';

const activo = { idCierre: 2, fechaApertura: '2026-12-01T08:05:00', fechaCierre: null, cerrado: false, activo: true, cantidadGastos: 3, totalGastos: 4500.5, cantidadDetalles: 12, cantidadCobranzas: 2, totalCobranzas: 20000 };
const cerrado = { idCierre: 1, fechaApertura: '2026-11-01T08:00:00', fechaCierre: '2026-12-01T08:05:00', cerrado: true, activo: false, cantidadGastos: 0, totalGastos: 0, cantidadDetalles: 0, cantidadCobranzas: 0, totalCobranzas: 0 };
const sinActivo = { metodo: 'GET', ruta: '/cierres/activo', responder: { status: 409, body: { title: 'Sin cierre activo', detail: 'No hay un cierre activo.' } } } as const;

test.describe('Cierres', () => {
  test('lista los cierres y abre uno nuevo avisando que cierra el activo', async ({ page }) => {
    const pedidos = await simularApi(page, [
      { metodo: 'GET', ruta: '/cierres', responder: { body: pagina([activo, cerrado]) } },
      { metodo: 'GET', ruta: '/cierres/activo', responder: { body: activo } },
      { metodo: 'POST', ruta: '/cierres', responder: { status: 201, body: { ...activo, idCierre: 3 } } },
    ]);
    await page.goto('/');
    await page.getByRole('link', { name: 'Cierres' }).click();
    const filas = page.locator('table.tabla tbody tr');
    await expect(filas).toHaveCount(2);
    await expect(filas.nth(0)).toContainText('01/12/2026 08:05');
    await expect(filas.nth(0)).toContainText('Activo');
    await expect(filas.nth(0)).toContainText('4.500,50');
    await expect(filas.nth(0)).toContainText('20.000,00');
    await expect(filas.nth(1)).toContainText('Cerrado');
    await expect(filas.nth(1).getByRole('button')).toHaveCount(0);

    await page.getByRole('button', { name: 'Abrir cierre' }).click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toContainText('Se va a cerrar el cierre N.º 2');
    expect(pedidosA(pedidos, 'POST', '/cierres')).toHaveLength(0);
    await dialogo.getByRole('button', { name: 'Abrir cierre' }).click();
    await expect(page.getByText('Se abrió el cierre N.º 3.')).toBeVisible();
    expect(pedidosA(pedidos, 'POST', '/cierres')).toHaveLength(1);
  });

  test('cierra el activo con confirmación', async ({ page }) => {
    const pedidos = await simularApi(page, [
      { metodo: 'GET', ruta: '/cierres', responder: { body: pagina([activo]) } },
      { metodo: 'GET', ruta: '/cierres/activo', responder: { body: activo } },
      { metodo: 'POST', ruta: '/cierres/2/cerrar', responder: { body: { ...activo, cerrado: true, activo: false } } },
    ]);
    await page.goto('/procesos/cierres');
    await page.getByRole('button', { name: 'Cerrar el cierre N.º 2' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cerrar', exact: true }).click();
    await expect(page.getByText('Se cerró el cierre N.º 2.')).toBeVisible();
    expect(pedidosA(pedidos, 'POST', '/cierres/2/cerrar')).toHaveLength(1);
  });

  test('avisa cuando no hay ninguno activo', async ({ page }) => {
    await simularApi(page, [sinActivo]);
    await page.goto('/procesos/cierres');
    await expect(page.getByText('No hay un cierre activo: no se pueden cargar')).toBeVisible();
    await expect(page.getByText('Todavía no hay cierres.')).toBeVisible();
  });
});
