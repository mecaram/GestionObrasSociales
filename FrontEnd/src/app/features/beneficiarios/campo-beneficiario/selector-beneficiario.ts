import { signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { describirPersona } from '../../familiares/familiar.model';
import { BuscadorSugerencias, MAX_SUGERENCIAS } from '../../liquidaciones/renglon/buscador-sugerencias';
import { Beneficiario } from '../beneficiario.model';
import { BeneficiariosService } from '../beneficiarios.service';

/**
 * Campo para elegir un beneficiario por apellido y nombre: el código elegido (`id`), el texto que se
 * escribe (`texto`) y las sugerencias. Si se cambia el texto, el beneficiario deja de estar elegido.
 */
export class SelectorBeneficiario {
  readonly buscador: BuscadorSugerencias<Beneficiario>;
  /** Código registrado que ya no existe (para avisarlo). */
  readonly inexistente = signal<number | null>(null);

  constructor(
    readonly id: FormControl<number | null>,
    readonly texto: FormControl<string>,
    api: BeneficiariosService,
    alElegir: () => void,
  ) {
    this.buscador = new BuscadorSugerencias<Beneficiario>(
      texto,
      (t) => api.listar({ busqueda: t, pagina: 1, tamanioPagina: MAX_SUGERENCIAS }),
      (b) => {
        this.mostrar(b.idBeneficiario, b.nombre, b.nroDoc);
        alElegir();
      },
    );
    texto.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (id.value !== null) {
        id.setValue(null);
      }
    });
  }

  /** Deja elegido el beneficiario y muestra su nombre sin disparar una nueva búsqueda. */
  mostrar(id: number | null, nombre: string | null, nroDoc: string | null): void {
    this.id.setValue(id);
    this.texto.setValue(id === null ? '' : describirPersona(id, nombre, nroDoc), { emitEvent: false });
  }

  limpiar(campo: HTMLInputElement): void {
    this.mostrar(null, null, null);
    this.buscador.cerrar();
    campo.focus();
  }
}
