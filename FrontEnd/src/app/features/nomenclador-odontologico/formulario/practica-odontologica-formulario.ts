import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { formatearImporte, importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImporte } from '../../../shared/validadores';
import { NomencladorOdontologicoService } from '../nomenclador-odontologico.service';

type CampoPractica = 'codigo' | 'nombre' | 'arancel' | 'diferenciado';

@Component({
  selector: 'app-practica-odontologica-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './practica-odontologica-formulario.html',
})
export class PracticaOdontologicaFormulario {
  private readonly api = inject(NomencladorOdontologicoService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Id de la práctica en edición; null en un alta. */
  protected readonly idEdicion = PracticaOdontologicaFormulario.leerId(
    inject(ActivatedRoute).snapshot.paramMap.get('idPractica'),
  );
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion
    ? ['/archivos/nomenclador-odontologico', this.idEdicion]
    : ['/archivos/nomenclador-odontologico'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    codigo: ['', [Validators.required, Validators.pattern(/^\d{1,10}$/)]],
    nombre: ['', [Validators.required, Validators.maxLength(255)]],
    arancel: ['', [validarImporte]],
    diferenciado: ['', [validarImporte]],
  });

  /** Vista previa del total, igual al que calcula la API al guardar. */
  protected readonly total = toSignal(
    this.form.valueChanges.pipe(
      map(() => {
        const arancel = leerImporte(this.form.controls.arancel.value) ?? 0;
        const diferenciado = leerImporte(this.form.controls.diferenciado.value) ?? 0;
        return Number.isNaN(arancel) || Number.isNaN(diferenciado) ? null : arancel + diferenciado;
      }),
    ),
    { initialValue: 0 },
  );
  protected readonly formatearImporte = formatearImporte;

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (p) => {
            this.form.patchValue({
              codigo: p.codigo ?? '',
              nombre: p.nombre ?? '',
              arancel: importeParaEditar(p.arancel),
              diferenciado: importeParaEditar(p.diferenciado),
            });
            this.cargando.set(false);
          },
          error: (err) => {
            this.error.set(mensajeDeError(err));
            this.cargando.set(false);
          },
        });
    }
  }

  private static leerId(valor: string | null): number | null {
    return valor === null ? null : Number(valor);
  }

  protected invalido(campo: CampoPractica): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos = {
      codigo: v.codigo.trim(),
      nombre: v.nombre.trim(),
      arancel: leerImporte(v.arancel),
      diferenciado: leerImporte(v.diferenciado),
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (p) =>
        this.router.navigate(['/archivos/nomenclador-odontologico', p.idPractica], {
          state: {
            mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'La práctica se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
