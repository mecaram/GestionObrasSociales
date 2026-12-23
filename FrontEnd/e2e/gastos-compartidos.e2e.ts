import { expect, test } from '@playwright/test';
import { pagina, pedidosA, simularApi } from './api-simulada';

const consultorios = [
  { idConsultorio: 3, consultorio: 'Consultorio 1', profesional: 'Pérez Ana', importe: 12500.5 },
  { idConsultorio: 4, consultorio: 'Consultorio 2', profesional: null, importe: null },
];
const gastos = [
  { idGastoCompartido: 1, fechaCobranza: '2026-12-10', periodoMes: 12, periodoAnio: 2026, idConsultorio: 3, consultorio: 'Consultorio 1', profesional: 'Pérez Ana', importe: 15000.5, idMetodoPago: 1, metodoPago: 'Efectivo', idCierre: 5, cierreFechaApertura: '2026-11-01T08:00:00', cierreCerrado: false },
  { idGastoCompartido: 2, fechaCobranza: '2026-11-20', periodoMes: 11, periodoAnio: 2026, idConsultorio: 4, consultorio: 'Consultorio 2', profesional: null, importe: 8200, idMetodoPago: 2, metodoPago: 'Transferencia', idCierre: 7, cierreFechaApertura: '2026-12-01T08:00:00', cierreCerrado: false },
];
const listaConsultorios = { metodo: 'GET', ruta: '/consultorios/todos', responder: { body: consultorios } } as const;
const listaMetodos = {
  metodo: 'GET',
  ruta: '/metodos-de-pago/todos',
  responder: { body: [{ idMetodoPago: 1, nombre: 'Efectivo' }, { idMetodoPago: 2, nombre: 'Transferencia' }] },
} as const;
const cierreActivo = { metodo: 'GET', ruta: '/cierres/activo', responder: { body: { idCierre: 7, fechaApertura: '2026-12-01T08:00:00' } } } as const;

test.describe('Gastos compartidos', () => {
  test('se abre desde el menú, lista y filtra los gastos', async ({ page }) => {
    const pedidos = await simularApi(page, [
      listaConsultorios,
      { metodo: 'GET', ruta: '/gastos-compartidos', responder: { body: pagina(gastos) } },
      { metodo: 'GET', ruta: '/gastos-compartidos/anios', responder: { body: [2026] } },
    ]);
    await page.goto('/');
    await page.getByRole('link', { name: 'Gastos compartidos' }).click();
    await expect(page).toHaveURL(/\/archivos\/gastos-compartidos$/);

    const filas = page.locator('table.tabla tbody tr');
    await expect(filas).toHaveCount(2);
    await expect(filas.nth(0)).toContainText('Diciembre/2026');
    await expect(filas.nth(0)).toContainText('Pérez Ana');
    await expect(filas.nth(0)).toContainText('10/12/2026');
    await expect(filas.nth(0)).toContainText('Efectivo');
    await expect(filas.nth(0)).toContainText('15.000,50');

    await page.getByLabel('Consultorio', { exact: true }).selectOption('4');
    await expect.poll(() => pedidos.some((p) => p.url().includes('idConsultorio=4'))).toBe(true);
    await page.getByLabel('Año').selectOption('2026');
    await expect.poll(() => pedidos.some((p) => p.url().includes('anio=2026'))).toBe(true);
  });

  test('no deja guardar sin consultorio, importe, fecha de cobranza ni método de pago', async ({ page }) => {
    const pedidos = await simularApi(page, [listaConsultorios, listaMetodos, cierreActivo]);
    await page.goto('/archivos/gastos-compartidos/nuevo');
    await page.getByLabel('Fecha de cobranza').fill('');
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page.getByText('Elegí el consultorio.')).toBeVisible();
    await expect(page.getByText('Ingresá el importe.')).toBeVisible();
    await expect(page.getByText('Ingresá la fecha de cobranza.')).toBeVisible();
    await expect(page.getByText('Elegí el método de pago.')).toBeVisible();
    expect(pedidosA(pedidos, 'POST', '/gastos-compartidos')).toHaveLength(0);
  });

  test('da de alta un gasto con la fecha de hoy propuesta y muestra la consulta', async ({ page }) => {
    const pedidos = await simularApi(page, [
      listaConsultorios,
      listaMetodos,
      cierreActivo,
      { metodo: 'POST', ruta: '/gastos-compartidos', responder: { status: 201, body: gastos[1] } },
      { metodo: 'GET', ruta: '/gastos-compartidos/2', responder: { body: gastos[1] } },
    ]);
    await page.goto('/archivos/gastos-compartidos/nuevo');
    const d = new Date();
    const hoy = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await expect(page.getByLabel('Fecha de cobranza')).toHaveValue(hoy);
    await page.getByLabel('Consultorio').selectOption({ label: 'Consultorio 2' });
    await page.getByLabel('Mes').selectOption({ label: 'Noviembre' });
    await page.getByLabel('Año').fill('2026');
    await page.getByLabel('Importe').fill('8200');
    await page.getByLabel('Método de pago').selectOption({ label: 'Transferencia' });
    await expect(page.getByText('Cierre N.º 7 (abierto el 01/12/2026)')).toBeVisible();
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page).toHaveURL(/\/archivos\/gastos-compartidos\/2$/);
    await expect(page.getByText('El gasto compartido se dio de alta correctamente.')).toBeVisible();
    await expect(page.getByText('20/11/2026')).toBeVisible();
    await expect(page.getByText('Transferencia')).toBeVisible();
    await expect(page.getByText('N.º 7')).toBeVisible();
    const [post] = pedidosA(pedidos, 'POST', '/gastos-compartidos');
    expect(post.postDataJSON()).toEqual({ idConsultorio: 4, periodoMes: 11, periodoAnio: 2026, importe: 8200, fechaCobranza: hoy, idMetodoPago: 2 });
  });

  test('propone el importe del consultorio sin pisar el que escribió el usuario', async ({ page }) => {
    await simularApi(page, [listaConsultorios, cierreActivo]);
    await page.goto('/archivos/gastos-compartidos/nuevo');
    const consultorio = page.getByLabel('Consultorio');
    const importe = page.getByLabel('Importe');

    await consultorio.selectOption({ label: 'Consultorio 1 – Pérez Ana' });
    await expect(importe).toHaveValue('12500,5');
    // Un consultorio sin importe no deja el del anterior.
    await consultorio.selectOption({ label: 'Consultorio 2' });
    await expect(importe).toHaveValue('');

    await importe.fill('999');
    await consultorio.selectOption({ label: 'Consultorio 1 – Pérez Ana' });
    await expect(importe).toHaveValue('999');
  });

  test('avisa cuando no hay un cierre activo', async ({ page }) => {
    await simularApi(page, [
      listaConsultorios,
      { metodo: 'GET', ruta: '/cierres/activo', responder: { status: 409, body: { title: 'Sin cierre activo', detail: 'No hay un cierre activo.' } } },
    ]);
    await page.goto('/archivos/gastos-compartidos/nuevo');
    await expect(page.getByText('No hay un cierre activo. Sin un cierre activo no se puede guardar el gasto.')).toBeVisible();
  });

  test('modifica un gasto y muestra el aviso si el período está repetido', async ({ page }) => {
    const detail = 'El consultorio "Consultorio 1" ya tiene un gasto compartido para Diciembre/2026. Modificá ese.';
    const pedidos = await simularApi(page, [
      listaConsultorios,
      listaMetodos,
      cierreActivo,
      { metodo: 'GET', ruta: '/gastos-compartidos/1', responder: { body: gastos[0] } },
      { metodo: 'PUT', ruta: '/gastos-compartidos/1', responder: { status: 409, body: { title: 'Gasto compartido repetido', detail } } },
    ]);
    await page.goto('/archivos/gastos-compartidos/1/editar');
    await expect(page.getByLabel('Consultorio').locator('option:checked')).toHaveText('Consultorio 1 – Pérez Ana');
    await expect(page.getByLabel('Fecha de cobranza')).toHaveValue('2026-12-10');
    // Muestra el cierre del gasto, no el activo.
    await expect(page.getByText('Cierre N.º 5 (abierto el 01/11/2026)')).toBeVisible();
    await expect(page.getByLabel('Método de pago').locator('option:checked')).toHaveText('Efectivo');
    // Conserva el importe guardado, no el del consultorio.
    await expect(page.getByLabel('Importe')).toHaveValue(/^15000,50?$/);
    await page.getByLabel('Fecha de cobranza').fill('2026-12-15');
    await page.getByRole('button', { name: 'Guardar cambios' }).click();

    await expect(page.getByRole('alert')).toHaveText(detail);
    const [put] = pedidosA(pedidos, 'PUT', '/gastos-compartidos/1');
    expect(put.postDataJSON()).toEqual({ idConsultorio: 3, periodoMes: 12, periodoAnio: 2026, importe: 15000.5, fechaCobranza: '2026-12-15', idMetodoPago: 1 });
  });

  test('con el cierre cerrado no permite modificar ni dar de baja', async ({ page }) => {
    const cerrado = { ...gastos[0], cierreCerrado: true };
    await simularApi(page, [
      { metodo: 'GET', ruta: '/gastos-compartidos', responder: { body: pagina([cerrado, gastos[1]]) } },
      { metodo: 'GET', ruta: '/gastos-compartidos/1', responder: { body: cerrado } },
    ]);
    await page.goto('/archivos/gastos-compartidos');
    const filas = page.locator('table.tabla tbody tr');
    await expect(filas.nth(0).getByTitle('Consultar')).toBeVisible();
    await expect(filas.nth(0).getByTitle('Modificar')).toHaveCount(0);
    await expect(filas.nth(0).getByTitle('Dar de baja')).toHaveCount(0);
    await expect(filas.nth(1).getByTitle('Modificar')).toBeVisible();

    await filas.nth(0).getByTitle('Consultar').click();
    await expect(page.getByText('El cierre está cerrado: el gasto no se puede modificar ni dar de baja.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Modificar' })).toHaveCount(0);

    await page.goto('/archivos/gastos-compartidos/1/editar');
    await expect(page.getByRole('alert')).toHaveText('El cierre N.º 5 está cerrado: el gasto no se puede modificar.');
    await expect(page.getByRole('button', { name: 'Guardar cambios' })).toHaveCount(0);
  });

  test('da de baja un gasto con confirmación', async ({ page }) => {
    const pedidos = await simularApi(page, [
      { metodo: 'GET', ruta: '/gastos-compartidos', responder: { body: pagina(gastos) } },
      { metodo: 'DELETE', ruta: '/gastos-compartidos/2', responder: { status: 204 } },
    ]);
    await page.goto('/archivos/gastos-compartidos');
    await page.getByRole('button', { name: 'Dar de baja Consultorio 2 Noviembre/2026' }).click();
    expect(pedidosA(pedidos, 'DELETE', '/gastos-compartidos/2')).toHaveLength(0);
    await page.getByRole('dialog').getByRole('button', { name: 'Dar de baja' }).click();

    await expect(page.getByText('Se dio de baja el gasto compartido de Consultorio 2 Noviembre/2026.')).toBeVisible();
    expect(pedidosA(pedidos, 'DELETE', '/gastos-compartidos/2')).toHaveLength(1);
  });
});
