import { expect, test } from '@playwright/test';
import { pagina, pedidosA, simularApi } from './api-simulada';

const importes = [
  { idImporteSuscripcion: 1, suscripcion: 'Sindicato', suscripcionDescripcion: 'Sindicato', periodoAnio: 2027, periodoMes: 1, importe: 10000 },
  { idImporteSuscripcion: 2, suscripcion: 'Panteon', suscripcionDescripcion: 'Panteón', periodoAnio: 2026, periodoMes: 12, importe: 7500.5 },
];
const cobranza = {
  idCobranzaSuscripcion: 4, idRecibo: 5, fechaCobranza: '2027-01-10', idBeneficiario: 10, beneficiario: 'Pérez Juan', beneficiarioNroDoc: '20123456',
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
    await expect(filas.nth(0).locator('td').nth(0)).toHaveText('5');
    await expect(filas.nth(0)).toContainText('Sindicato');
    await expect(filas.nth(0)).toContainText('Enero/2027');
    await expect(filas.nth(0)).toContainText('10.000,00');
    await expect(filas.nth(0).getByTitle('Modificar')).toBeVisible();
    await expect(filas.nth(1).getByTitle('Modificar')).toHaveCount(0);
    await expect(filas.nth(1).getByTitle('Dar de baja')).toHaveCount(0);

    await page.getByLabel('Buscar').fill('pérez');
    await page.getByLabel('Suscripción').selectOption('Panteon');
    await page.getByLabel('Año del período').selectOption('2026');
    await page.getByLabel('Recibo N.º').fill('5');
    await expect
      .poll(() => {
        const q = new URL(pedidosA(pedidos, 'GET', '/cobranzas-suscripciones').at(-1)!.url()).searchParams;
        return [q.get('busqueda'), q.get('suscripcion'), q.get('anio'), q.get('recibo')];
      })
      .toEqual(['pérez', 'Panteon', '2026', '5']);
  });

  test('ordena por cada columna y conserva el orden al recargar', async ({ page }) => {
    const pedidos = await simularApi(page, [...comunes, { metodo: 'GET', ruta: '/cobranzas-suscripciones', responder: { body: pagina([cobranza]) } }]);
    const ultimo = () => {
      const q = new URL(pedidosA(pedidos, 'GET', '/cobranzas-suscripciones').at(-1)!.url()).searchParams;
      return [q.get('orden'), q.get('descendente')];
    };
    const columna = (nombre: string) => page.getByRole('columnheader', { name: nombre });
    await page.goto('/procesos/cobranzas-suscripciones');
    await expect(columna('Fecha')).toHaveAttribute('aria-sort', 'descending');
    expect(ultimo()).toEqual(['fecha', 'true']);

    for (const [nombre, orden] of [['Recibo', 'recibo'], ['Beneficiario', 'beneficiario'], ['Suscripción', 'suscripcion'], ['Período', 'periodo'], ['Importe', 'importe']]) {
      await columna(nombre).getByRole('button').click();
      await expect.poll(ultimo).toEqual([orden, 'false']);
      await columna(nombre).getByRole('button').click();
      await expect.poll(ultimo).toEqual([orden, 'true']);
    }
    await page.reload();
    await expect(columna('Importe')).toHaveAttribute('aria-sort', 'descending');
  });

  test('cobra varios períodos juntos en un mismo recibo', async ({ page }) => {
    const pendientes = [
      importes[1],
      importes[0],
      { ...importes[1], idImporteSuscripcion: 3, periodoAnio: 2027, periodoMes: 1 },
      { ...importes[0], idImporteSuscripcion: 4, periodoMes: 2 },
    ];
    const creadas = [cobranza, { ...cobranza, idCobranzaSuscripcion: 5, idImporteSuscripcion: 4, periodoMes: 2, importe: 9000 }];
    const pedidos = await simularApi(page, [
      ...comunes,
      { metodo: 'GET', ruta: '/cobranzas-suscripciones/pendientes', responder: { body: pendientes } },
      { metodo: 'POST', ruta: '/cobranzas-suscripciones', responder: { status: 201, body: creadas } },
      { metodo: 'GET', ruta: '/cobranzas-suscripciones/4', responder: { body: cobranza } },
      { metodo: 'GET', ruta: '/cobranzas-suscripciones/5', responder: { body: creadas[1] } },
      { metodo: 'GET', ruta: '/cobranzas-suscripciones', responder: { body: pagina(creadas) } },
    ]);
    await page.goto('/procesos/cobranzas-suscripciones/nuevo');
    await expect(page.getByText('Cierre N.º 7 (abierto el 02/01/2027)')).toBeVisible();
    const guardar = page.getByRole('button', { name: 'Dar de alta' });
    await guardar.click();
    await expect(page.getByText('Buscá y elegí el beneficiario.')).toBeVisible();

    await page.getByRole('combobox', { name: /^Beneficiario/ }).fill('juan');
    await page.getByRole('option', { name: /Pérez Juan/ }).click();
    await expect(page.locator('table.tabla tbody tr')).toHaveCount(4);
    await guardar.click();
    await expect(page.getByText('Marcá al menos un período.')).toBeVisible();

    // Un rango de una sola suscripción marca solo esos períodos.
    await page.getByLabel('Suscripción', { exact: true }).selectOption('Sindicato');
    await page.getByLabel('Desde').selectOption({ label: 'Enero/2027' });
    await page.getByLabel('Hasta').selectOption({ label: 'Diciembre/2026' });
    await expect(page.getByRole('button', { name: 'Marcar rango' })).toBeDisabled();
    await page.getByLabel('Hasta').selectOption({ label: 'Febrero/2027' });
    await page.getByRole('button', { name: 'Marcar rango' }).click();
    await expect(page.getByLabel('Cobrar Sindicato Enero/2027')).toBeChecked();
    await expect(page.getByLabel('Cobrar Sindicato Febrero/2027')).toBeChecked();
    await expect(page.getByLabel('Cobrar Panteón Enero/2027')).not.toBeChecked();
    await expect(page.getByText(/Total del recibo:.*20\.000,00.*2 períodos/)).toBeVisible();

    const importe = page.getByLabel('Importe de Sindicato Febrero/2027');
    await importe.fill('0');
    await guardar.click();
    await expect(page.getByText('Ingresá un importe mayor que cero.')).toBeVisible();
    expect(pedidosA(pedidos, 'POST', '/cobranzas-suscripciones')).toHaveLength(0);
    await importe.fill('9000');
    await expect(page.getByText(/Total del recibo:.*19\.000,00/)).toBeVisible();
    await page.getByLabel('Fecha de cobranza').fill('2027-01-10');
    await guardar.click();

    await expect(page).toHaveURL(/\/procesos\/cobranzas-suscripciones\/4$/);
    await expect(page.getByRole('status')).toContainText(/Se generó el recibo N\.º 5: 2 períodos por .*19\.000,00/);
    const [post] = pedidosA(pedidos, 'POST', '/cobranzas-suscripciones');
    expect(post.postDataJSON()).toEqual({
      idBeneficiario: 10,
      fechaCobranza: '2027-01-10',
      periodos: [{ idImporteSuscripcion: 1, importe: 10000 }, { idImporteSuscripcion: 4, importe: 9000 }],
    });

    // La consulta muestra los demás períodos del recibo y permite pasar a ellos.
    await expect(page.getByRole('heading', { name: 'Períodos del recibo N.º 5' })).toBeVisible();
    await page.getByRole('link', { name: 'Sindicato Febrero/2027' }).click();
    await expect(page).toHaveURL(/\/5$/);
    await expect(page.getByRole('heading', { level: 2 })).toContainText('Sindicato Febrero/2027');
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
      { metodo: 'GET', ruta: '/cobranzas-suscripciones', responder: { body: pagina([cobranza]) } },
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
