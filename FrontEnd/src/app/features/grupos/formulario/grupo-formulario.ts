import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImporte } from '../../../shared/validadores';
import { GruposService } from '../grupos.service';

type CampoGrupo = 'nombre' | 'tipo' | 'honorariosDirecto' | 'gastosDirecto' | 'honorariosNoDirecto' | 'gastosNoDirecto';

@Component({
  selector: 'app-grupo-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './grupo-formulario.html',
})
export class GrupoFormulario {
  private readonly api = inject(GruposService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código del grupo en edición; null en un alta. */
  protected readonly idEdicion = GrupoFormulario.leerId(inject(ActivatedRoute).snapshot.paramMap.get('idGrupo'));
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/grupos', this.idEdicion] : ['/archivos/grupos'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly tipos = toSignal(this.api.tipos().pipe(catchError(() => of<string[]>([]))), { initialValue: [] as string[] });

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.maxLength(80)]],
    tipo: ['', [Validators.required]],
    honorariosDirecto: ['', [validarImporte]],
    gastosDirecto: ['', [validarImporte]],
    honorariosNoDirecto: ['', [validarImporte]],
    gastosNoDirecto: ['', [validarImporte]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (g) => {
            this.form.patchValue({
              nombre: g.nombre ?? '',
              tipo: g.tipo ?? '',
              honorariosDirecto: importeParaEditar(g.honorariosDirecto),
              gastosDirecto: importeParaEditar(g.gastosDirecto),
              honorariosNoDirecto: importeParaEditar(g.honorariosNoDirecto),
              gastosNoDirecto: importeParaEditar(g.gastosNoDirecto),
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

  protected invalido(campo: CampoGrupo): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  /** El tipo cargado no figura entre los admitidos (por ejemplo, escrito distinto en la base). */
  protected tipoFueraDeLista(): boolean {
    const tipo = this.form.controls.tipo.value;
    const tipos = this.tipos();
    return tipo !== '' && tipos.length > 0 && !tipos.includes(tipo);
  }

  protected guardar(): void {
    if (this.form.invalid || this.tipoFueraDeLista()) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos = {
      nombre: v.nombre.trim(),
      tipo: v.tipo,
      honorariosDirecto: leerImporte(v.honorariosDirecto),
      gastosDirecto: leerImporte(v.gastosDirecto),
      honorariosNoDirecto: leerImporte(v.honorariosNoDirecto),
      gastosNoDirecto: leerImporte(v.gastosNoDirecto),
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (g) =>
        this.router.navigate(['/archivos/grupos', g.idGrupo], {
          state: {
            mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'El grupo se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
