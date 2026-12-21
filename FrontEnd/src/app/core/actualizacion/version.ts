/**
 * La versión del frontend publicado es el nombre del script principal que genera el build de producción
 * (main-<hash>.js): el hash cambia en cada compilación. En desarrollo (main.js, sin hash) no hay versión.
 */
const PATRON_SCRIPT_PRINCIPAL = /main-[A-Za-z0-9_-]+\.js/;

/** Versión a partir del HTML de index.html o de la URL de un script; null si no tiene hash. */
export function versionDe(texto: string | null | undefined): string | null {
  return texto?.match(PATRON_SCRIPT_PRINCIPAL)?.[0] ?? null;
}

/** Versión con la que se abrió la página que está en pantalla. */
export function versionCargada(documento: Document): string | null {
  for (const script of Array.from(documento.scripts)) {
    const version = versionDe(script.getAttribute('src'));
    if (version) {
      return version;
    }
  }
  return null;
}
