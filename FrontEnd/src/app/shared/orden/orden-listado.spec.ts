import { convertToParamMap } from '@angular/router';
import { OrdenListado, parametrosDeListado } from './orden-listado';

describe('OrdenListado', () => {
  const crear = (alCambiar = () => {}) =>
    new OrdenListado(['periodo', 'importe'], () => ({ campo: 'periodo', descendente: true }), alCambiar);

  it('arranca con el orden predeterminado y no lo guarda en la URL', () => {
    const orden = crear();
    expect(orden.sentido('periodo')).toBe('descending');
    expect(orden.sentido('importe')).toBeNull();
    expect(orden.filtro()).toEqual({ orden: 'periodo', descendente: true });
    expect(orden.parametrosUrl()).toEqual({ orden: null, sentido: null });
  });

  it('ordena ascendente la primera vez, invierte la segunda y avisa cada cambio', () => {
    let cambios = 0;
    const orden = crear(() => cambios++);
    orden.ordenarPor('importe');
    expect(orden.parametrosUrl()).toEqual({ orden: 'importe', sentido: 'asc' });
    orden.ordenarPor('importe');
    expect(orden.parametrosUrl()).toEqual({ orden: 'importe', sentido: 'desc' });
    orden.ordenarPor('periodo');
    expect(orden.filtro()).toEqual({ orden: 'periodo', descendente: false });
    expect(cambios).toBe(3);
  });

  it('lee el orden de la URL e ignora columnas desconocidas', () => {
    const orden = crear();
    orden.leerUrl(convertToParamMap({ orden: 'importe', sentido: 'desc' }));
    expect(orden.sentido('importe')).toBe('descending');
    orden.leerUrl(convertToParamMap({ orden: 'otra', sentido: 'asc' }));
    expect(orden.sentido('periodo')).toBe('descending');
  });

  it('solo manda el orden a la API cuando se indica', () => {
    expect(parametrosDeListado({ pagina: 2, tamanioPagina: 20 }).toString()).toBe('pagina=2&tamanioPagina=20');
    expect(parametrosDeListado({ pagina: 1, tamanioPagina: 20, orden: 'importe' }).toString()).toBe(
      'pagina=1&tamanioPagina=20&orden=importe&descendente=false',
    );
  });
});
