import { expect, test } from '@playwright/test';
import { pagina, pedidosA, simularApi } from './api-simulada';

const importes = [
  { idImporteSuscripcion: 1, suscripcion: 'Panteon', suscripcionDescripcion: 'Panteón', periodoAnio: 2026, periodoMes: 12, importe: 15000.5 },
  { idImporteSuscripcion: 2, suscripcion: 'Sindicato', suscripcionDescripcion: 'Sindicato', periodoAnio: 2026, periodoMes: 11, importe: 8200 },
];

test.describe('Importes de suscripciones', () => {
  test('lista los importes con período, suscripción e importe', async ({ page }) => {
    const pedidos = await simularApi(page, [
      { metodo: 'GET', ruta: '/importes-suscripciones', responder: { body: pagina(importes) } },
      { metodo: 'GET', ruta: '/importes-suscripciones/anios', responder: { body: [2026, 2025] } },
    ]);
    await page.goto('/archivos/importes-suscripciones');

    const filas = page.locator('table.tabla tbody tr');
    await expect(filas).toHaveCount(2);
    await expect(filas.nth(0)).toContainText('Diciembre/2026');
    await expect(filas.nth(0)).toContainText('Panteón');
    await expect(filas.nth(0)).toContainText('15.000,50');
    await expect(filas.nth(1)).toContainText('Noviembre/2026');
    await expect(page.getByText('Mostrando 1–2 de 2')).toBeVisible();

    // El filtro por suscripción se manda a la API.
    await page.getByLabel('Suscripción').selectOption('Sindicato');
    await expect.poll(() => pedidos.some((p) => p.url().includes('suscripcion=Sindicato'))).toBe(true);
    await expect(page.getByLabel('Año').locator('option')).toHaveText(['Todos', '2026', '2025']);
  });

  test('no deja guardar sin suscripción ni importe', async ({ page }) => {
    const pedidos = await simularApi(page);
    await page.goto('/archivos/importes-suscripciones/nuevo');

    // Propone el mes y el año actuales.
    const hoy = new Date();
    await expect(page.getByLabel('Año')).toHaveValue(String(hoy.getFullYear()));

    await page.getByRole('button', { name: 'Dar de alta' }).click();
    await expect(page.getByText('Elegí la suscripción.')).toBeVisible();
    await expect(page.getByText('Ingresá el importe.')).toBeVisible();

    await page.getByLabel('Importe').fill('0');
    await expect(page.getByText('El importe debe ser mayor que cero.')).toBeVisible();
    expect(pedidosA(pedidos, 'POST', '/importes-suscripciones')).toHaveLength(0);
  });

  test('da de alta un importe y muestra la consulta', async ({ page }) => {
    const creado = { idImporteSuscripcion: 9, suscripcion: 'Panteon', suscripcionDescripcion: 'Panteón', periodoAnio: 2027, periodoMes: 3, importe: 12345.67 };
    const pedidos = await simularApi(page, [
      { metodo: 'POST', ruta: '/importes-suscripciones', responder: { status: 201, body: creado } },
      { metodo: 'GET', ruta: '/importes-suscripciones/9', responder: { body: creado } },
    ]);
    await page.goto('/archivos/importes-suscripciones/nuevo');

    await page.getByLabel('Suscripción').selectOption('Panteon');
    await page.getByLabel('Mes').selectOption({ label: 'Marzo' });
    await page.getByLabel('Año').fill('2027');
    await page.getByLabel('Importe').fill('12345,67');
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page).toHaveURL(/\/archivos\/importes-suscripciones\/9$/);
    await expect(page.getByText('El importe de suscripción se dio de alta correctamente.')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2 })).toContainText('Panteón · Marzo/2027');

    const [post] = pedidosA(pedidos, 'POST', '/importes-suscripciones');
    expect(post.postDataJSON()).toEqual({ suscripcion: 'Panteon', periodoMes: 3, periodoAnio: 2027, importe: 12345.67 });
  });

  test('muestra el aviso de la API cuando el período ya existe', async ({ page }) => {
    await simularApi(page, [
      {
        metodo: 'POST',
        ruta: '/importes-suscripciones',
        responder: { status: 409, body: { title: 'Importe repetido', detail: 'Ya hay un importe de Sindicato para Enero/2026. Modificá ese.' } },
      },
    ]);
    await page.goto('/archivos/importes-suscripciones/nuevo');

    await page.getByLabel('Suscripción').selectOption('Sindicato');
    await page.getByLabel('Mes').selectOption({ label: 'Enero' });
    await page.getByLabel('Año').fill('2026');
    await page.getByLabel('Importe').fill('5000');
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page.getByRole('alert')).toHaveText('Ya hay un importe de Sindicato para Enero/2026. Modificá ese.');
    await expect(page).toHaveURL(/\/nuevo$/);
  });
});
