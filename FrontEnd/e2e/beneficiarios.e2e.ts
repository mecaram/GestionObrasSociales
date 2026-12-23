import { expect, test } from '@playwright/test';
import { pedidosA, simularApi } from './api-simulada';

test.describe('Beneficiarios', () => {
  test('filtra por obra social, sindicato y panteón', async ({ page }) => {
    const pedidos = await simularApi(page);
    const ultimo = () => new URL(pedidosA(pedidos, 'GET', '/beneficiarios').at(-1)!.url()).searchParams;
    await page.goto('/archivos/beneficiarios');

    await page.getByLabel('Obra social').check();
    await expect.poll(() => ultimo().get('obraSocial')).toBe('true');
    expect(ultimo().has('sindicato')).toBe(false);
    await page.getByLabel('Sindicato').check();
    await page.getByLabel('Panteón').check();
    await expect.poll(() => ultimo().get('panteon')).toBe('true');
    expect(ultimo().get('sindicato')).toBe('true');
    expect(ultimo().get('obraSocial')).toBe('true');

    // Los filtros quedan en la URL y se restauran.
    await expect(page).toHaveURL(/panteon=true/);
    await page.reload();
    await expect(page.getByLabel('Sindicato')).toBeChecked();

    await page.getByRole('button', { name: 'Limpiar' }).click();
    await expect(page.getByLabel('Obra social')).not.toBeChecked();
    await expect.poll(() => ultimo().has('obraSocial')).toBe(false);
  });

  test('la modalidad se elige entre Activo y Jubilado y se manda a la API', async ({ page }) => {
    const pedidos = await simularApi(page, [
      { metodo: 'POST', ruta: '/beneficiarios', responder: (p) => ({ status: 201, body: { ...p.postDataJSON(), idBeneficiario: 99, tipoBeneficiarioDescripcion: 'Directo' } }) },
      { metodo: 'GET', ruta: '/beneficiarios/99', responder: { body: { idBeneficiario: 99, nroDoc: '30111222', nombre: 'Prueba Ana', modalidad: 'Jubilado', obraSocial: true, sindicato: false, panteon: true } } },
    ]);
    await page.goto('/archivos/beneficiarios/nuevo');

    const modalidad = page.getByLabel('Modalidad');
    await expect(modalidad.locator('option')).toHaveText(['Sin dato', 'Activo', 'Jubilado']);

    await page.getByLabel('Número de documento').fill('30111222');
    await page.getByLabel('Apellido y nombre').fill('Prueba Ana');
    await page.getByLabel('Tipo de beneficiario').selectOption({ index: 1 });
    await modalidad.selectOption('Jubilado');
    await page.getByLabel('Obra social').check();
    await page.getByLabel('Panteón').check();
    await page.getByRole('button', { name: 'Dar de alta' }).click();

    await expect(page).toHaveURL(/\/archivos\/beneficiarios\/99$/);
    const [post] = pedidosA(pedidos, 'POST', '/beneficiarios');
    expect(post.postDataJSON()).toMatchObject({
      nroDoc: '30111222',
      nombre: 'Prueba Ana',
      modalidad: 'Jubilado',
      obraSocial: true,
      sindicato: false,
      panteon: true,
    });
  });
});
