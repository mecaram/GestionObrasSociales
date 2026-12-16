import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImporte } from '../../../shared/validadores';
import { GrupoResumen } from '../../grupos/grupo.model';
import { GruposService } from '../../grupos/grupos.service';
import { NomencladorService } from '../nomenclador.service';
import { TIPOS_PRACTICA } from '../practica.model';

type CampoPractica = 'codigo' | 'nombre' | 'tipoPractica' | 'idGrupo' | 'honorarios' | 'gastos';

@Component({
  selector: 'app-practica-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './practica-formulario.html',
})
export class PracticaFormulario {
  private readonly api = inject(NomencladorService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Id de la práctica en edición; null en un alta. */
  protected readonly idEdicion = PracticaFormulario.leerId(inject(ActivatedRoute).snapshot.paramMap.get('idPractica'));
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/nomenclador', this.idEdicion] : ['/archivos/nomenclador'];

  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly codigoRepetido = signal(false);
  /** Grupo guardado que no existe en la tabla de grupos: se avisa y se pide elegir otro. */
  protected readonly grupoInexistente = signal<number | null>(null);
  protected readonly tiposPractica = TIPOS_PRACTICA;

  protected readonly grupos = toSignal(inject(GruposService).todos().pipe(catchError(() => of<GrupoResumen[]>([]))), {
    initialValue: [] as GrupoResumen[],
  });

  protected readonly form = this.fb.group({
    codigo: ['', [Validators.required, Validators.pattern(/^\d{1,10}$/)]],
    nombre: ['', [Validators.required, Validators.maxLength(255)]],
    tipoPractica: ['Medica', [Validators.required]],
    idGrupo: this.fb.control<number | null>(null, Validators.required),
    honorarios: ['', [validarImporte]],
    gastos: ['', [validarImporte]],
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (p) => {
            const grupoValido = p.grupo !== null;
            this.grupoInexistente.set(grupoValido ? null : p.idGrupo);
            this.codigoRepetido.set(p.codigoRepetido);
            this.form.patchValue({
              codigo: p.codigo ?? '',
              nombre: p.nombre ?? '',
              tipoPractica: TIPOS_PRACTICA.some((t) => t.valor === p.tipoPractica) ? p.tipoPractica! : '',
              idGrupo: grupoValido ? p.idGrupo : null,
              honorarios: importeParaEditar(p.honorarios),
              gastos: importeParaEditar(p.gastos),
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
      tipoPractica: v.tipoPractica,
      idGrupo: v.idGrupo!,
      honorarios: leerImporte(v.honorarios),
      gastos: leerImporte(v.gastos),
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (p) =>
        this.router.navigate(['/archivos/nomenclador', p.idPractica], {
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
