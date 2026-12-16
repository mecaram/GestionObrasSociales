import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { MedicoDatos } from '../medico.model';
import { MedicosService } from '../medicos.service';

const MATRICULA = /^\d{1,8}$/;

@Component({
  selector: 'app-medico-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './medico-formulario.html',
})
export class MedicoFormulario {
  private readonly api = inject(MedicosService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código del médico en edición; null en un alta. */
  protected readonly idMedicoEdicion = MedicoFormulario.leerId(inject(ActivatedRoute).snapshot.paramMap.get('idMedico'));
  protected readonly esEdicion = this.idMedicoEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/medicos', this.idMedicoEdicion] : ['/archivos/medicos'];

  protected readonly especialidades = toSignal(this.api.especialidades().pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  protected readonly categorias = toSignal(this.api.categorias().pipe(catchError(() => of([]))), { initialValue: [] });

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Código de especialidad registrado que no existe en la tabla de especialidades. */
  protected readonly especialidadInexistente = signal<number | null>(null);

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    idEspecialidad: this.fb.control<number | null>(null, Validators.required),
    idCategoria: ['', [Validators.required]],
    matriculaProvincial: ['', [Validators.pattern(MATRICULA)]],
    matriculaNacional: ['', [Validators.pattern(MATRICULA)]],
  });

  constructor() {
    if (this.idMedicoEdicion !== null) {
      forkJoin([this.api.obtener(this.idMedicoEdicion), this.api.especialidades()])
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: ([m, especialidades]) => {
            const especialidadValida = especialidades.some((e) => e.idEspecialidad === m.idEspecialidad);
            if (!especialidadValida && m.idEspecialidad !== null) {
              this.especialidadInexistente.set(m.idEspecialidad);
            }
            this.form.patchValue({
              nombre: m.nombre ?? '',
              idEspecialidad: especialidadValida ? m.idEspecialidad : null,
              idCategoria: m.idCategoria ?? '',
              matriculaProvincial: m.matriculaProvincial?.toString() ?? '',
              matriculaNacional: m.matriculaNacional?.toString() ?? '',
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

  private static leerId(valor: string | null): number | null {
    return valor === null ? null : Number(valor);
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
    const numero = (valor: string) => (valor.trim() ? Number(valor) : null);
    const datos: MedicoDatos = {
      nombre: v.nombre.trim(),
      idEspecialidad: v.idEspecialidad!,
      idCategoria: v.idCategoria,
      matriculaProvincial: numero(v.matriculaProvincial),
      matriculaNacional: numero(v.matriculaNacional),
    };

    const operacion =
      this.idMedicoEdicion !== null ? this.api.actualizar(this.idMedicoEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (m) =>
        this.router.navigate(['/archivos/medicos', m.idMedico], {
          state: {
            mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'El médico se dio de alta correctamente.',
          },
        }),
      error: (e) => {
        this.error.set(mensajeDeError(e));
        this.guardando.set(false);
      },
    });
  }
}
