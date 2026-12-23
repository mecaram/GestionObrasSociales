import { expect, test } from '@playwright/test';
import { pagina, pedidosA, simularApi } from './api-simulada';

/** Pantalla, ruta de la API, columnas en el orden en que se ven y orden predeterminado. */
const listados: [pantalla: string, api: string, columnas: string[], inicial: [string, 'true' | 'false']][] = [
  ['/archivos/bancos', '/bancos', ['nombre', 'sucursal', 'nroCuenta', 'cuenta'], ['nombre', 'false']],
  ['/archivos/beneficiarios', '/beneficiarios', ['nroDoc', 'nombre', 'tipo', 'celular', 'correo'], ['nombre', 'false']],
  ['/procesos/cierres', '/cierres', ['numero', 'apertura', 'cierre', 'estado', 'gastos', 'totalGastos', 'cobranzas', 'totalCobranzas', 'detalles'], ['numero', 'true']],
  ['/archivos/consultorios', '/consultorios', ['nombre', 'profesional', 'importe'], ['nombre', 'false']],
  ['/archivos/cuentas', '/cuentas', ['nombre', 'grupo'], ['grupo', 'false']],
  ['/archivos/empresas', '/empresas', ['nombre', 'cuit', 'domicilio', 'localidad', 'telefono'], ['nombre', 'false']],
  ['/archivos/especialidades', '/especialidades', ['nombre', 'medicos'], ['nombre', 'false']],
  ['/archivos/familiares', '/familiares', ['beneficiario', 'familiar', 'parentesco'], ['beneficiario', 'false']],
  ['/archivos/gastos-compartidos', '/gastos-compartidos', ['periodo', 'consultorio', 'fechaCobranza', 'metodoPago', 'importe'], ['periodo', 'true']],
  ['/archivos/grupos', '/grupos', ['nombre', 'tipo', 'honorariosDirecto', 'gastosDirecto', 'honorariosNoDirecto', 'gastosNoDirecto'], ['nombre', 'false']],
  ['/procesos/liquidaciones', '/liquidaciones', ['periodo', 'titulo', 'prestador', 'fecha', 'renglones', 'total'], ['periodo', 'true']],
  ['/archivos/localidades', '/localidades', ['nombre'], ['nombre', 'false']],
  ['/archivos/medicos', '/medicos', ['nombre', 'especialidad', 'matriculaProvincial', 'matriculaNacional'], ['nombre', 'false']],
  ['/archivos/metodos-de-pago', '/metodos-de-pago', ['nombre'], ['nombre', 'false']],
  ['/archivos/nomenclador', '/nomenclador', ['codigo', 'nombre', 'tipo', 'grupo', 'honorarios', 'gastos'], ['codigo', 'false']],
  ['/archivos/prestadores', '/prestadores', ['nombre', 'cuit', 'liquidaciones'], ['nombre', 'false']],
  ['/archivos/proveedores', '/proveedores', ['nombre'], ['nombre', 'false']],
  ['/archivos/servicios', '/servicios', ['nombre', 'consultorio', 'importe', 'cantidad', 'total', 'actualizacion'], ['nombre', 'false']],
  ['/archivos/importes-suscripciones', '/importes-suscripciones', ['periodo', 'suscripcion', 'importe'], ['periodo', 'true']],
  ['/procesos/cobranzas-suscripciones', '/cobranzas-suscripciones', ['recibo', 'fecha', 'beneficiario', 'suscripcion', 'periodo', 'importe'], ['fecha', 'true']],
];

for (const [pantalla, api, columnas, inicial] of listados) {
  test(`${pantalla} se ordena por cada columna en los dos sentidos`, async ({ page }) => {
    const pedidos = await simularApi(page, [{ metodo: 'GET', ruta: api, responder: { body: pagina([]) } }]);
    const ultimo = () => {
      const q = new URL(pedidosA(pedidos, 'GET', api).at(-1)!.url()).searchParams;
      return [q.get('orden'), q.get('descendente')];
    };
    await page.goto(pantalla);

    const titulos = page.locator('thead th[aria-sort]');
    await expect(titulos).toHaveCount(columnas.length);
    // Todas las columnas con datos ordenan: solo queda afuera la de acciones.
    await expect(page.locator('thead th[scope="col"]:not([aria-sort])')).toHaveCount(1);
    await expect(titulos.nth(columnas.indexOf(inicial[0]))).toHaveAttribute('aria-sort', inicial[1] === 'true' ? 'descending' : 'ascending');
    await expect.poll(ultimo).toEqual(inicial);

    for (const [i, columna] of columnas.entries()) {
      // La columna del orden inicial ya está activa: el primer clic la invierte.
      const primero = columna === inicial[0] && i === 0 && inicial[1] === 'false' ? 'true' : 'false';
      for (const descendente of [primero, primero === 'true' ? 'false' : 'true']) {
        await titulos.nth(i).getByRole('button').click();
        await expect.poll(ultimo).toEqual([columna, descendente]);
        await expect(titulos.nth(i)).toHaveAttribute('aria-sort', descendente === 'true' ? 'descending' : 'ascending');
      }
    }
    await expect(page.locator('thead th[aria-sort$="ending"]')).toHaveCount(1);
  });
}

test('el nomenclador con repetidos se ordena de entrada por práctica', async ({ page }) => {
  await simularApi(page);
  await page.goto('/archivos/nomenclador');
  await expect(page.getByRole('columnheader', { name: 'Código' })).toHaveAttribute('aria-sort', 'ascending');
  await page.getByRole('checkbox').check();
  await expect(page.getByRole('columnheader', { name: 'Práctica' })).toHaveAttribute('aria-sort', 'ascending');
  await expect(page).not.toHaveURL(/orden=/);
});
