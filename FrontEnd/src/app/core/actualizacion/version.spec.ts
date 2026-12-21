import { versionCargada, versionDe } from './version';

describe('versionDe', () => {
  it('toma el nombre del script principal con hash', () => {
    const html = '<script src="polyfills-AB12.js" type="module"></script><script src="main-UWKEITEL.js" type="module"></script>';
    expect(versionDe(html)).toBe('main-UWKEITEL.js');
    expect(versionDe('http://localhost:5200/main-x_Y-9.js')).toBe('main-x_Y-9.js');
  });

  it('devuelve null sin hash (desarrollo) o sin texto', () => {
    expect(versionDe('<script src="main.js"></script>')).toBeNull();
    expect(versionDe('')).toBeNull();
    expect(versionDe(null)).toBeNull();
  });
});

describe('versionCargada', () => {
  it('busca el script principal de la página', () => {
    const doc = document.implementation.createHTMLDocument('prueba');
    doc.body.innerHTML = '<script src="chunk-1.js"></script><script src="main-ABC123.js"></script>';
    expect(versionCargada(doc)).toBe('main-ABC123.js');
  });

  it('devuelve null si la página no tiene versión', () => {
    const doc = document.implementation.createHTMLDocument('prueba');
    doc.body.innerHTML = '<script src="main.js"></script>';
    expect(versionCargada(doc)).toBeNull();
  });
});
