import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas end-to-end (carpeta e2e). Abren la app con `ng serve` en Chromium y simulan la API
 * (ver e2e/api-simulada.ts): no hace falta el backend y no se escribe nada en la base de datos.
 *
 *   npm run e2e          ejecuta las pruebas (reusa el ng serve de http://localhost:4200 si ya está corriendo)
 *   npm run e2e:ui       las abre en la interfaz de Playwright para verlas paso a paso
 *   npx playwright show-report   muestra el informe HTML de la última ejecución
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4200',
    locale: 'es-AR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: 'npx ng serve --port 4200',
    url: 'http://localhost:4200',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
