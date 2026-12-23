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

  test('genera un importe por cada mes del rango', async ({ page }) => {
    const creados = [11, 12, 1, 2].map((mes, i) => ({ ...importes[1], idImporteSuscripcion: 20 + i, periodoMes: mes, periodoAnio: mes > 2 ? 2026 : 2027 }));
    const pedidos = await simularApi(page, [
      { metodo: 'POST', ruta: '/importes-suscripciones/rango', responder: { status: 201, body: creados } },
      { metodo: 'GET', ruta: '/importes-suscripciones', responder: { body: pagina(creados) } },
    ]);
    await page.goto('/archivos/importes-suscripciones/nuevo');

    await page.getByLabel('Suscripción').selectOption('Sindicato');
    await page.getByLabel('Cargar un rango de períodos').check();
    await page.getByLabel('Mes desde').selectOption({ label: 'Noviembre' });
    await page.getByLabel('Año desde').fill('2026');
    await page.getByLabel('Mes hasta').selectOption({ label: 'Febrero' });
    await page.getByLabel('Año hasta').fill('2026');
    await page.getByLabel('Importe').fill('10000');

    // Invertido: avisa y no manda nada.
    await expect(page.getByText('El período hasta no puede ser anterior al período desde.')).toBeVisible();
    await page.getByRole('button', { name: 'Dar de alta' }).click();
    expect(pedidosA(pedidos, 'POST', '/importes-suscripciones/rango')).toHaveLength(0);

    await page.getByLabel('Año hasta').fill('2027');
    await expect(page.getByText('Se van a generar 4 registros, de Noviembre/2026 a Febrero/2027')).toBeVisible();
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page.getByText('Se dieron de alta 4 importes de Sindicato, de Noviembre/2026 a Febrero/2027.')).toBeVisible();
    await expect(page.locator('table.tabla tbody tr')).toHaveCount(4);
    const [post] = pedidosA(pedidos, 'POST', '/importes-suscripciones/rango');
    expect(post.postDataJSON()).toEqual({ suscripcion: 'Sindicato', mesDesde: 11, anioDesde: 2026, mesHasta: 2, anioHasta: 2027, importe: 10000 });
    expect(pedidosA(pedidos, 'POST', '/importes-suscripciones')).toHaveLength(0);
  });

  test('no ofrece el rango al modificar', async ({ page }) => {
    await simularApi(page, [{ metodo: 'GET', ruta: '/importes-suscripciones/2', responder: { body: importes[1] } }]);
    await page.goto('/archivos/importes-suscripciones/2/editar');
    await expect(page.getByLabel('Importe')).toHaveValue('8200');
    await expect(page.getByLabel('Cargar un rango de períodos')).toHaveCount(0);
  });

  test('ordena por cada columna, invierte el sentido y lo conserva al recargar', async ({ page }) => {
    const pedidos = await simularApi(page, [{ metodo: 'GET', ruta: '/importes-suscripciones', responder: { body: { ...pagina(importes), total: 45 } } }]);
    const ultimo = () => {
      const q = new URL(pedidosA(pedidos, 'GET', '/importes-suscripciones').at(-1)!.url()).searchParams;
      return [q.get('orden'), q.get('descendente'), q.get('pagina')];
    };
    const columna = (nombre: string) => page.getByRole('columnheader', { name: nombre });
    const ordenar = (nombre: string) => columna(nombre).getByRole('button').click();
    await page.goto('/archivos/importes-suscripciones');

    // De entrada, del período más reciente al más viejo.
    await expect(columna('Período')).toHaveAttribute('aria-sort', 'descending');
    expect(ultimo()).toEqual(['periodo', 'true', '1']);

    await page.getByRole('button', { name: 'Siguiente' }).click();
    await expect.poll(ultimo).toEqual(['periodo', 'true', '2']);

    // Cambiar el orden vuelve a la primera página.
    await ordenar('Importe');
    await expect.poll(ultimo).toEqual(['importe', 'false', '1']);
    await expect(columna('Importe')).toHaveAttribute('aria-sort', 'ascending');
    await expect(columna('Período')).toHaveAttribute('aria-sort', 'none');
    await ordenar('Importe');
    await expect.poll(ultimo).toEqual(['importe', 'true', '1']);
    await ordenar('Suscripción');
    await expect.poll(ultimo).toEqual(['suscripcion', 'false', '1']);
    await ordenar('Suscripción');
    await expect.poll(ultimo).toEqual(['suscripcion', 'true', '1']);

    await expect(page).toHaveURL(/orden=suscripcion&sentido=desc/);
    await page.reload();
    await expect(columna('Suscripción')).toHaveAttribute('aria-sort', 'descending');
    expect(ultimo()).toEqual(['suscripcion', 'true', '1']);

    await ordenar('Período');
    await expect.poll(ultimo).toEqual(['periodo', 'false', '1']);
  });
});
