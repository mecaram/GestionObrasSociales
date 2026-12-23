import { Page, expect, test } from '@playwright/test';
import { pagina, pedidosA, simularApi } from './api-simulada';

function beneficiario(idBeneficiario: number, nombre: string, nroDoc: string) {
  return {
    idBeneficiario, nroDoc, tipoDoc: 'DNI', nombre, tipoBeneficiario: 1, tipoBeneficiarioDescripcion: 'Directo',
    fechaNacimiento: null, telefonoFijo: null, telefonoCelular: null, correoElectronico: null, modalidad: null,
    titular: null, obraSocial: false, sindicato: false, panteon: false,
  };
}

const perez = beneficiario(10, 'Pérez Juan', '20123456');
const gomez = beneficiario(11, 'Gómez Pérez Lucía', '45111222');

const vinculo = {
  id: 7, idBeneficiario: 10, beneficiario: 'Pérez Juan', beneficiarioNroDoc: '20123456',
  idFamiliar: 11, familiar: 'Gómez Pérez Lucía', familiarNroDoc: '45111222', familiarFechaNacimiento: '2010-05-04', parentesco: 'Hijo/a',
};

/** Busca por nombre: devuelve los beneficiarios cuyo nombre contiene el texto. */
function buscarBeneficiarios(url: string) {
  const texto = (new URL(url).searchParams.get('busqueda') ?? '').toLowerCase();
  return pagina([perez, gomez].filter((b) => b.nombre.toLowerCase().includes(texto)));
}

/** Buscadores del formulario (por rol: la etiqueta sola también coincide con el botón X "Quitar el …"). */
const campoBeneficiario = (page: Page) => page.getByRole('combobox', { name: /^Beneficiario/ });
const campoFamiliar = (page: Page) => page.getByRole('combobox', { name: /^Familiar/ });

test.describe('Familiares', () => {
  test('da de alta un vínculo eligiendo beneficiario y familiar por nombre', async ({ page }) => {
    const pedidos = await simularApi(page, [
      { metodo: 'GET', ruta: '/beneficiarios', responder: (p) => ({ body: buscarBeneficiarios(p.url()) }) },
      { metodo: 'GET', ruta: '/familiares/parentescos', responder: { body: ['Sobrino/a'] } },
      { metodo: 'POST', ruta: '/familiares', responder: { status: 201, body: vinculo } },
      { metodo: 'GET', ruta: '/familiares/7', responder: { body: vinculo } },
    ]);
    await page.goto('/archivos/familiares/nuevo');

    // Beneficiario: escribe parte del nombre y elige de las sugerencias.
    await campoBeneficiario(page).fill('juan');
    await page.getByRole('option', { name: /Pérez Juan/ }).click();
    await expect(campoBeneficiario(page)).toHaveValue('Pérez Juan (DNI 20123456)');

    // Familiar: después de elegir el beneficiario el foco pasa a este campo.
    await expect(campoFamiliar(page)).toBeFocused();
    await campoFamiliar(page).fill('lucía');
    await page.getByRole('option', { name: /Gómez Pérez Lucía/ }).click();
    await expect(campoFamiliar(page)).toHaveValue('Gómez Pérez Lucía (DNI 45111222)');

    // Parentesco: sugiere los fijos más los ya cargados.
    await expect(page.locator('#lista-parentescos option[value="Sobrino/a"]')).toHaveCount(1);
    await page.getByLabel('Parentesco').fill('Hijo/a');
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page).toHaveURL(/\/archivos\/familiares\/7$/);
    await expect(page.getByText('El familiar se dio de alta correctamente.')).toBeVisible();
    await expect(page.getByText('Pérez Juan (DNI 20123456)')).toBeVisible();
    await expect(page.getByText('04/05/2010')).toBeVisible();

    const [post] = pedidosA(pedidos, 'POST', '/familiares');
    expect(post.postDataJSON()).toEqual({ idBeneficiario: 10, idFamiliar: 11, parentesco: 'Hijo/a' });
  });

  test('pide elegir beneficiario y familiar, y la X quita el elegido', async ({ page }) => {
    const pedidos = await simularApi(page, [
      { metodo: 'GET', ruta: '/beneficiarios', responder: (p) => ({ body: buscarBeneficiarios(p.url()) }) },
    ]);
    await page.goto('/archivos/familiares/nuevo');

    await page.getByRole('button', { name: 'Dar de alta' }).click();
    await expect(page.getByText('Buscá y elegí el beneficiario.')).toBeVisible();
    await expect(page.getByText('Buscá y elegí el familiar.')).toBeVisible();

    await campoBeneficiario(page).fill('juan');
    await page.getByRole('option', { name: /Pérez Juan/ }).click();
    await page.getByRole('button', { name: 'Quitar el beneficiario' }).click();
    await expect(campoBeneficiario(page)).toHaveValue('');
    await expect(campoBeneficiario(page)).toBeFocused();

    // Texto escrito pero sin elegir de la lista: no se guarda.
    await campoBeneficiario(page).fill('xyz');
    await expect(page.getByText('No hay beneficiarios con ese nombre.')).toBeVisible();
    await page.getByRole('button', { name: 'Dar de alta' }).click();
    expect(pedidosA(pedidos, 'POST', '/familiares')).toHaveLength(0);
  });

  test('desde la consulta del beneficiario abre el listado filtrado y el alta con el beneficiario elegido', async ({ page }) => {
    const pedidos = await simularApi(page, [
      { metodo: 'GET', ruta: '/beneficiarios/10', responder: { body: perez } },
      { metodo: 'GET', ruta: '/familiares', responder: { body: pagina([vinculo]) } },
    ]);
    await page.goto('/archivos/beneficiarios/10');

    // El botón de la consulta (el menú lateral también tiene un enlace Familiares).
    await page.locator('.acciones-pagina').getByRole('link', { name: 'Familiares' }).click();
    await expect(page).toHaveURL(/\/archivos\/familiares\?idBeneficiario=10$/);
    await expect(page.locator('#filtro-beneficiario')).toHaveValue('Pérez Juan');
    expect(pedidosA(pedidos, 'GET', '/familiares').some((p) => p.url().includes('idBeneficiario=10'))).toBe(true);
    await expect(page.locator('table.tabla tbody tr')).toHaveCount(1);
    await expect(page.locator('table.tabla tbody tr').first()).toContainText('Hijo/a');

    await page.getByRole('link', { name: 'Nuevo familiar' }).click();
    await expect(campoBeneficiario(page)).toHaveValue('Pérez Juan (DNI 20123456)');
  });

  test('quita un familiar después de confirmar en el diálogo', async ({ page }) => {
    let quitado = false;
    const pedidos = await simularApi(page, [
      { metodo: 'GET', ruta: '/familiares', responder: () => ({ body: pagina(quitado ? [] : [vinculo]) }) },
      { metodo: 'DELETE', ruta: '/familiares/7', responder: () => ((quitado = true), { status: 204 }) },
    ]);
    await page.goto('/archivos/familiares');

    await page.getByRole('button', { name: /Quitar familiar/ }).click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toContainText('deja de figurar como familiar de Pérez Juan');

    // Cancelar no borra nada.
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    expect(pedidosA(pedidos, 'DELETE', '/familiares/7')).toHaveLength(0);

    await page.getByRole('button', { name: /Quitar familiar/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Dar de baja' }).click();
    await expect(page.getByText('Se quitó a Gómez Pérez Lucía como familiar.')).toBeVisible();
    await expect(page.getByText('No se encontraron familiares.')).toBeVisible();
    expect(pedidosA(pedidos, 'DELETE', '/familiares/7')).toHaveLength(1);
  });
});
