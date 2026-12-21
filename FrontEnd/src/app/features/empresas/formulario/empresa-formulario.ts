import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { Localidad } from '../../localidades/localidad.model';
import { LocalidadesService } from '../../localidades/localidades.service';
import { normalizarCuit } from '../../prestadores/prestador.model';
import { EmpresasService } from '../empresas.service';

type CampoEmpresa = 'empresa' | 'cuit' | 'domicilio' | 'telefono';

/** Alta y modificación de una empresa. El nombre es obligatorio; el CUIT, opcional pero válido si se carga. */
@Component({
  selector: 'app-empresa-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './empresa-formulario.html',
})
export class EmpresaFormulario {
  private readonly api = inject(EmpresasService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código de la empresa en edición; null en un alta. */
  protected readonly idEdicion = EmpresaFormulario.leerId(inject(ActivatedRoute).snapshot.paramMap.get('idEmpresa'));
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/empresas', this.idEdicion] : ['/archivos/empresas'];

  protected readonly localidades = toSignal(
    inject(LocalidadesService).todos().pipe(catchError(() => of<Localidad[]>([]))),
    { initialValue: [] as Localidad[] },
  );
  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Localidad guardada que ya no existe en la tabla de localidades. */
  protected readonly localidadInexistente = signal<number | null>(null);

  protected readonly form = this.fb.group({
    empresa: ['', [Validators.required, Validators.maxLength(50)]],
    cuit: ['', [validarCuitOpcional]],
    domicilio: ['', [Validators.maxLength(50)]],
    telefono: ['', [Validators.maxLength(50)]],
    idLocalidad: this.fb.control<number | null>(null),
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (e) => {
            const localidadValida = e.idLocalidad === null || e.localidad !== null;
            this.localidadInexistente.set(localidadValida ? null : e.idLocalidad);
            this.form.patchValue({
              empresa: e.empresa ?? '',
              cuit: e.cuit ?? '',
              domicilio: e.domicilio ?? '',
              telefono: e.telefono ?? '',
              idLocalidad: localidadValida ? e.idLocalidad : null,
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

  protected invalido(campo: CampoEmpresa): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  /** Al salir del campo, muestra el CUIT con guiones si es válido. */
  protected formatearCuit(): void {
    const cuit = normalizarCuit(this.form.controls.cuit.value);
    if (cuit) {
      this.form.controls.cuit.setValue(cuit);
    }
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos = {
      empresa: v.empresa.trim(),
      cuit: v.cuit.trim() ? normalizarCuit(v.cuit) : null,
      domicilio: v.domicilio.trim() || null,
      telefono: v.telefono.trim() || null,
      idLocalidad: v.idLocalidad,
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (e) =>
        this.router.navigate(['/archivos/empresas', e.idEmpresa], {
          state: {
            mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'La empresa se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}

/** CUIT opcional: vacío es válido; si tiene algo, tiene que ser un CUIT válido. */
function validarCuitOpcional(control: AbstractControl<string>): ValidationErrors | null {
  return control.value?.trim() && normalizarCuit(control.value) === null ? { cuit: true } : null;
}
