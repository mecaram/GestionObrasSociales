import { expect, test } from '@playwright/test';
import { simularApi } from './api-simulada';

test.describe('Menú lateral', () => {
  test.beforeEach(async ({ page }) => {
    await simularApi(page);
    await page.goto('/');
  });

  test('muestra Procesos Diarios antes que Archivos', async ({ page }) => {
    const grupos = page.getByRole('navigation', { name: 'Menú principal' }).locator('.cabecera-grupo');
    await expect(grupos).toHaveText(['Procesos Diarios', 'Archivos']);
  });

  test('tiene las opciones nuevas y navega a ellas', async ({ page }) => {
    const menu = page.getByRole('navigation', { name: 'Menú principal' });
    await expect(menu.getByRole('link', { name: 'Liquidaciones' })).toBeVisible();

    await menu.getByRole('link', { name: 'Familiares' }).click();
    await expect(page).toHaveURL(/\/archivos\/familiares$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Familiares' })).toBeVisible();

    await menu.getByRole('link', { name: 'Importes de suscripciones' }).click();
    await expect(page).toHaveURL(/\/archivos\/importes-suscripciones$/);
    await expect(page.getByRole('heading', { level: 2, name: 'Importes de suscripciones' })).toBeVisible();
  });

  test('pliega y despliega un grupo', async ({ page }) => {
    const archivos = page.getByRole('button', { name: 'Archivos' });
    await expect(archivos).toHaveAttribute('aria-expanded', 'true');
    await archivos.click();
    await expect(archivos).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('link', { name: 'Beneficiarios' })).toHaveCount(0);
    await archivos.click();
    await expect(page.getByRole('link', { name: 'Beneficiarios' })).toBeVisible();
  });
});
