import { Page, Request, Route } from '@playwright/test';

/** URL de la API en desarrollo (src/environments/environment.ts). */
export const API = 'http://localhost:5116/api';

type Metodo = 'GET' | 'POST' | 'PUT' | 'DELETE';

interface Respuesta {
  status?: number;
  body?: unknown;
}

interface Regla {
  metodo: Metodo;
  /** Ruta después de /api, por ejemplo /familiares o /familiares/7 (sin query string). */
  ruta: string | RegExp;
  responder: Respuesta | ((pedido: Request) => Respuesta);
}

export function pagina<T>(elementos: T[], total = elementos.length, tamanioPagina = 20) {
  return { elementos, total, pagina: 1, tamanioPagina };
}

/** Listas que la app espera como arreglo (no como página): si nadie las simula, devuelven []. */
const LISTAS = /\/(anios|parentescos|tipos|todos|todas|grupos)$/;

/**
 * Intercepta todos los pedidos a la API y responde con las reglas dadas.
 * Sin regla: GET devuelve una página vacía (o [] para las listas), y el resto un 500 para que la prueba falle a la vista.
 * Devuelve los pedidos recibidos, para verificar qué mandó la app.
 */
export async function simularApi(page: Page, reglas: Regla[] = []): Promise<Request[]> {
  const pedidos: Request[] = [];
  await page.route(`${API}/**`, async (route: Route) => {
    const pedido = route.request();
    pedidos.push(pedido);
    const ruta = new URL(pedido.url()).pathname.replace(/^\/api/, '');
    const regla = reglas.find(
      (r) => r.metodo === pedido.method() && (typeof r.ruta === 'string' ? r.ruta === ruta : r.ruta.test(ruta)),
    );

    let respuesta: Respuesta;
    if (regla) {
      respuesta = typeof regla.responder === 'function' ? regla.responder(pedido) : regla.responder;
    } else if (ruta === '/health') {
      respuesta = { body: { estado: 'ok', api: true, baseDeDatos: true, fechaHoraUtc: new Date().toISOString() } };
    } else if (pedido.method() === 'GET') {
      respuesta = { body: LISTAS.test(ruta) ? [] : pagina([]) };
    } else {
      respuesta = { status: 500, body: { title: `Pedido no simulado: ${pedido.method()} ${ruta}` } };
    }

    await route.fulfill({
      status: respuesta.status ?? 200,
      contentType: 'application/json',
      body: respuesta.body === undefined ? '' : JSON.stringify(respuesta.body),
    });
  });
  return pedidos;
}

/** Pedidos de un método a una ruta (sin query string). */
export function pedidosA(pedidos: Request[], metodo: Metodo, ruta: string): Request[] {
  return pedidos.filter((p) => p.method() === metodo && new URL(p.url()).pathname === `/api${ruta}`);
}
