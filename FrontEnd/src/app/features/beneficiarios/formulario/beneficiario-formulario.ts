import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { mensajeDeError } from '../../../shared/errores';
import { BeneficiarioDatos, MODALIDADES_BENEFICIARIO, TIPOS_BENEFICIARIO } from '../beneficiario.model';
import { BeneficiariosService } from '../beneficiarios.service';

/** Fecha de hoy en formato yyyy-MM-dd (hora local). */
function hoyIso(): string {
  const hoy = new Date();
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  const dia = String(hoy.getDate()).padStart(2, '0');
  return `${hoy.getFullYear()}-${mes}-${dia}`;
}

function leerId(valor: string | null): number | null {
  return valor === null ? null : Number(valor);
}

function fechaNoFutura(control: AbstractControl<string>): ValidationErrors | null {
  return control.value && control.value > hoyIso() ? { fechaFutura: true } : null;
}

@Component({
  selector: 'app-beneficiario-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './beneficiario-formulario.html',
})
export class BeneficiarioFormulario {
  private readonly api = inject(BeneficiariosService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Id del beneficiario en edición; null en un alta. */
  protected readonly idEdicion = leerId(inject(ActivatedRoute).snapshot.paramMap.get('idBeneficiario'));
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly tipos = TIPOS_BENEFICIARIO;
  protected readonly hoy = hoyIso();
  protected readonly modalidades = MODALIDADES_BENEFICIARIO;

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly volverA = computed(() =>
    this.esEdicion ? ['/archivos/beneficiarios', this.idEdicion] : ['/archivos/beneficiarios'],
  );

  protected readonly form = this.fb.group({
    nroDoc: ['', [Validators.required, Validators.pattern(/^\d{6,10}$/)]],
    tipoDoc: ['DNI', [Validators.maxLength(10)]],
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    tipoBeneficiario: this.fb.control<number | null>(null, Validators.required),
    fechaNacimiento: ['', [fechaNoFutura]],
    telefonoFijo: ['', [Validators.maxLength(80)]],
    telefonoCelular: ['', [Validators.maxLength(80)]],
    correoElectronico: ['', [Validators.email, Validators.maxLength(200)]],
    modalidad: [''],
    titular: ['' as '' | 'si' | 'no'],
    obraSocial: [false],
    sindicato: [false],
    panteon: [false],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (b) => {
            this.form.patchValue({
              nroDoc: b.nroDoc,
              tipoDoc: b.tipoDoc ?? 'DNI',
              nombre: b.nombre ?? '',
              tipoBeneficiario: b.tipoBeneficiario,
              fechaNacimiento: b.fechaNacimiento ?? '',
              telefonoFijo: b.telefonoFijo ?? '',
              telefonoCelular: b.telefonoCelular ?? '',
              correoElectronico: b.correoElectronico ?? '',
              modalidad: b.modalidad ?? '',
              titular: b.titular === null ? '' : b.titular ? 'si' : 'no',
              obraSocial: b.obraSocial,
              sindicato: b.sindicato,
              panteon: b.panteon,
            });
            this.cargando.set(false);
          },
          error: (e) => {
            this.error.set(mensajeDeError(e));
            this.cargando.set(false);
          },
        });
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
    const texto = (valor: string) => valor.trim() || null;
    const datos: BeneficiarioDatos = {
      nroDoc: v.nroDoc.trim(),
      nombre: v.nombre.trim(),
      tipoDoc: texto(v.tipoDoc),
      tipoBeneficiario: v.tipoBeneficiario!,
      fechaNacimiento: v.fechaNacimiento || null,
      telefonoFijo: texto(v.telefonoFijo),
      telefonoCelular: texto(v.telefonoCelular),
      correoElectronico: texto(v.correoElectronico),
      modalidad: texto(v.modalidad),
      titular: v.titular === '' ? null : v.titular === 'si',
      obraSocial: v.obraSocial,
      sindicato: v.sindicato,
      panteon: v.panteon,
    };

    const operacion =
      this.idEdicion !== null
        ? this.api.actualizar(this.idEdicion, datos)
        : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (b) =>
        this.router.navigate(['/archivos/beneficiarios', b.idBeneficiario], {
          state: { mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'El beneficiario se dio de alta correctamente.' },
        }),
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}
