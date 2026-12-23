import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { BeneficiariosService } from '../../beneficiarios/beneficiarios.service';
import { CampoBeneficiario } from '../../beneficiarios/campo-beneficiario/campo-beneficiario';
import { SelectorBeneficiario } from '../../beneficiarios/campo-beneficiario/selector-beneficiario';
import { FamiliarDatos, PARENTESCOS_SUGERIDOS } from '../familiar.model';
import { FamiliaresService } from '../familiares.service';

/**
 * Alta y modificación de un vínculo familiar: el beneficiario, el familiar (otro beneficiario) y el parentesco.
 * En un alta con ?idBeneficiario=… (desde la consulta del beneficiario) el beneficiario ya viene elegido.
 */
@Component({
  selector: 'app-familiar-formulario',
  imports: [ReactiveFormsModule, RouterLink, CampoBeneficiario],
  templateUrl: './familiar-formulario.html',
})
export class FamiliarFormulario {
  private readonly api = inject(FamiliaresService);
  private readonly beneficiariosApi = inject(BeneficiariosService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  private readonly ruta = inject(ActivatedRoute).snapshot;
  /** Código del vínculo en edición; null en un alta. */
  protected readonly idEdicion = this.ruta.paramMap.has('id') ? Number(this.ruta.paramMap.get('id')) : null;
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/familiares', this.idEdicion] : ['/archivos/familiares'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Parentescos sugeridos más los ya cargados, sin repetir. */
  protected readonly parentescos = signal<string[]>(PARENTESCOS_SUGERIDOS);

  protected readonly form = this.fb.group({
    idBeneficiario: this.fb.control<number | null>(null, Validators.required),
    textoBeneficiario: [''],
    idFamiliar: this.fb.control<number | null>(null, Validators.required),
    textoFamiliar: [''],
    parentesco: ['', [Validators.maxLength(200)]],
  });

  protected readonly beneficiario = new SelectorBeneficiario(
    this.form.controls.idBeneficiario,
    this.form.controls.textoBeneficiario,
    this.beneficiariosApi,
    () => setTimeout(() => document.getElementById('familiar-familiar')?.focus()),
  );
  protected readonly familiar = new SelectorBeneficiario(
    this.form.controls.idFamiliar,
    this.form.controls.textoFamiliar,
    this.beneficiariosApi,
    () => setTimeout(() => document.getElementById('parentesco')?.focus()),
  );

  constructor() {
    this.api
      .parentescos()
      .pipe(
        catchError(() => of<string[]>([])),
        takeUntilDestroyed(),
      )
      .subscribe((cargados) => this.parentescos.set([...new Set([...PARENTESCOS_SUGERIDOS, ...cargados])]));

    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (f) => {
            const beneficiarioExiste = f.idBeneficiario !== null && f.beneficiarioNroDoc !== null;
            this.beneficiario.inexistente.set(beneficiarioExiste ? null : f.idBeneficiario);
            this.beneficiario.mostrar(beneficiarioExiste ? f.idBeneficiario : null, f.beneficiario, f.beneficiarioNroDoc);

            const familiarExiste = f.familiarNroDoc !== null;
            this.familiar.inexistente.set(familiarExiste ? null : f.idFamiliar);
            this.familiar.mostrar(familiarExiste ? f.idFamiliar : null, f.familiar, f.familiarNroDoc);

            this.form.controls.parentesco.setValue(f.parentesco ?? '');
            this.cargando.set(false);
          },
          error: (err) => {
            this.error.set(mensajeDeError(err));
            this.cargando.set(false);
          },
        });
    } else {
      const idBeneficiario = Number(this.ruta.queryParamMap.get('idBeneficiario')) || null;
      if (idBeneficiario !== null) {
        this.beneficiariosApi
          .obtener(idBeneficiario)
          .pipe(takeUntilDestroyed())
          .subscribe({ next: (b) => this.beneficiario.mostrar(b.idBeneficiario, b.nombre, b.nroDoc), error: () => undefined });
      }
    }
  }

  protected invalido(nombre: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[nombre];
    return control.invalid && (control.touched || control.dirty);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos: FamiliarDatos = {
      idBeneficiario: v.idBeneficiario!,
      idFamiliar: v.idFamiliar!,
      parentesco: v.parentesco.trim() || null,
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (f) =>
        this.router.navigate(['/archivos/familiares', f.id], {
          state: { mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'El familiar se dio de alta correctamente.' },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
