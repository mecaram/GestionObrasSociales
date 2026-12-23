import { expect, test } from '@playwright/test';
import { pagina, pedidosA, simularApi } from './api-simulada';

const importes = [
  { idImporteSuscripcion: 1, suscripcion: 'Sindicato', suscripcionDescripcion: 'Sindicato', periodoAnio: 2027, periodoMes: 1, importe: 10000 },
  { idImporteSuscripcion: 2, suscripcion: 'Panteon', suscripcionDescripcion: 'Panteón', periodoAnio: 2026, periodoMes: 12, importe: 7500.5 },
];
const cobranza = {
  idCobranzaSuscripcion: 4, fechaCobranza: '2027-01-10', idBeneficiario: 10, beneficiario: 'Pérez Juan', beneficiarioNroDoc: '20123456',
  idImporteSuscripcion: 1, suscripcion: 'Sindicato', suscripcionDescripcion: 'Sindicato', periodoAnio: 2027, periodoMes: 1, importe: 10000,
  idCierre: 7, cierreFechaApertura: '2027-01-02T08:00:00', cierreCerrado: false,
};
const cerrada = { ...cobranza, idCobranzaSuscripcion: 3, beneficiario: 'Gómez Ana', idCierre: 6, cierreCerrado: true };
const comunes = [
  { metodo: 'GET', ruta: '/importes-suscripciones/todos', responder: { body: importes } },
  { metodo: 'GET', ruta: '/importes-suscripciones/anios', responder: { body: [2027, 2026] } },
  { metodo: 'GET', ruta: '/cierres/activo', responder: { body: { idCierre: 7, fechaApertura: '2027-01-02T08:00:00' } } },
  { metodo: 'GET', ruta: '/beneficiarios', responder: { body: pagina([{ idBeneficiario: 10, nroDoc: '20123456', nombre: 'Pérez Juan' }]) } },
] as const;

test.describe('Cobranzas de suscripciones', () => {
  test('se abre desde el menú, lista, filtra y bloquea las de un cierre cerrado', async ({ page }) => {
    const pedidos = await simularApi(page, [...comunes, { metodo: 'GET', ruta: '/cobranzas-suscripciones', responder: { body: pagina([cobranza, cerrada]) } }]);
    await page.goto('/');
    await page.getByRole('link', { name: 'Cobranzas de suscripciones' }).click();
    const filas = page.locator('table.tabla tbody tr');
    await expect(filas).toHaveCount(2);
    await expect(filas.nth(0)).toContainText('10/01/2027');
    await expect(filas.nth(0)).toContainText('Pérez Juan');
    await expect(filas.nth(0)).toContainText('Sindicato Enero/2027');
    await expect(filas.nth(0)).toContainText('10.000,00');
    await expect(filas.nth(0).getByTitle('Modificar')).toBeVisible();
    await expect(filas.nth(1).getByTitle('Modificar')).toHaveCount(0);
    await expect(filas.nth(1).getByTitle('Dar de baja')).toHaveCount(0);

    await page.getByLabel('Buscar').fill('pérez');
    await page.getByLabel('Suscripción').selectOption('Panteon');
    await page.getByLabel('Año del período').selectOption('2026');
    await expect
      .poll(() => {
        const q = new URL(pedidosA(pedidos, 'GET', '/cobranzas-suscripciones').at(-1)!.url()).searchParams;
        return [q.get('busqueda'), q.get('suscripcion'), q.get('anio')];
      })
      .toEqual(['pérez', 'Panteon', '2026']);
  });

  test('valida los obligatorios y da de alta con el importe propuesto', async ({ page }) => {
    const pedidos = await simularApi(page, [
      ...comunes,
      { metodo: 'POST', ruta: '/cobranzas-suscripciones', responder: { status: 201, body: cobranza } },
      { metodo: 'GET', ruta: '/cobranzas-suscripciones/4', responder: { body: cobranza } },
    ]);
    await page.goto('/procesos/cobranzas-suscripciones/nuevo');
    await expect(page.getByText('Cierre N.º 7 (abierto el 02/01/2027)')).toBeVisible();
    await page.getByRole('button', { name: 'Dar de alta' }).click();
    await expect(page.getByText('Buscá y elegí el beneficiario.')).toBeVisible();
    await expect(page.getByText('Elegí la suscripción y el período.')).toBeVisible();
    await expect(page.getByText('Ingresá el importe.')).toBeVisible();
    expect(pedidosA(pedidos, 'POST', '/cobranzas-suscripciones')).toHaveLength(0);

    await page.getByRole('combobox', { name: /^Beneficiario/ }).fill('juan');
    await page.getByRole('option', { name: /Pérez Juan/ }).click();
    const suscripcion = page.getByLabel('Suscripción y período');
    await suscripcion.selectOption({ index: 2 });
    await expect(page.getByLabel('Importe', { exact: false }).first()).toHaveValue('7500,5');
    await suscripcion.selectOption({ index: 1 });
    await expect(page.locator('#importe')).toHaveValue('10000');
    await page.getByLabel('Fecha de cobranza').fill('2027-01-10');
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page).toHaveURL(/\/procesos\/cobranzas-suscripciones\/4$/);
    await expect(page.getByText('La cobranza se dio de alta correctamente.')).toBeVisible();
    const [post] = pedidosA(pedidos, 'POST', '/cobranzas-suscripciones');
    expect(post.postDataJSON()).toEqual({ idBeneficiario: 10, idImporteSuscripcion: 1, importe: 10000, fechaCobranza: '2027-01-10' });
  });

  test('modifica conservando los datos y muestra el aviso de cobranza repetida', async ({ page }) => {
    const detail = 'Pérez Juan ya tiene cobrado Panteón de Diciembre/2026.';
    const pedidos = await simularApi(page, [
      ...comunes,
      { metodo: 'GET', ruta: '/cobranzas-suscripciones/4', responder: { body: { ...cobranza, importe: 9000 } } },
      { metodo: 'PUT', ruta: '/cobranzas-suscripciones/4', responder: { status: 409, body: { title: 'Cobranza repetida', detail } } },
    ]);
    await page.goto('/procesos/cobranzas-suscripciones/4/editar');
    await expect(page.getByRole('combobox', { name: /^Beneficiario/ })).toHaveValue('Pérez Juan (DNI 20123456)');
    await expect(page.locator('#importe')).toHaveValue('9000');
    await page.getByLabel('Suscripción y período').selectOption({ index: 2 });
    await expect(page.locator('#importe')).toHaveValue('9000');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();
    await expect(page.getByRole('alert')).toHaveText(detail);
    const [put] = pedidosA(pedidos, 'PUT', '/cobranzas-suscripciones/4');
    expect(put.postDataJSON()).toEqual({ idBeneficiario: 10, idImporteSuscripcion: 2, importe: 9000, fechaCobranza: '2027-01-10' });
  });

  test('da de baja con confirmación y no edita una cerrada', async ({ page }) => {
    const pedidos = await simularApi(page, [
      ...comunes,
      { metodo: 'GET', ruta: '/cobranzas-suscripciones/4', responder: { body: cobranza } },
      { metodo: 'GET', ruta: '/cobranzas-suscripciones/3', responder: { body: cerrada } },
      { metodo: 'DELETE', ruta: '/cobranzas-suscripciones/4', responder: { status: 204 } },
    ]);
    await page.goto('/procesos/cobranzas-suscripciones/3/editar');
    await expect(page.getByRole('alert')).toHaveText('El cierre N.º 6 está cerrado: la cobranza no se puede modificar.');
    await expect(page.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0);

    await page.goto('/procesos/cobranzas-suscripciones/4');
    await page.getByRole('button', { name: 'Dar de baja' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Dar de baja' }).click();
    await expect(page.getByText('Se dio de baja la cobranza de Sindicato Enero/2027 de Pérez Juan (DNI 20123456).')).toBeVisible();
    expect(pedidosA(pedidos, 'DELETE', '/cobranzas-suscripciones/4')).toHaveLength(1);
  });
});
