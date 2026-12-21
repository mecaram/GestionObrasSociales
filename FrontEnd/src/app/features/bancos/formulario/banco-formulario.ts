import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { Cuenta, describirCuenta } from '../../cuentas/cuenta.model';
import { CuentasService } from '../../cuentas/cuentas.service';
import { BancosService } from '../bancos.service';

/** Alta y modificación de un banco. El banco es obligatorio; sucursal, número de cuenta y cuenta, opcionales. */
@Component({
  selector: 'app-banco-formulario',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './banco-formulario.html',
})
export class BancoFormulario {
  private readonly api = inject(BancosService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Código del banco en edición; null en un alta. */
  protected readonly idEdicion = BancoFormulario.leerId(inject(ActivatedRoute).snapshot.paramMap.get('idBanco'));
  protected readonly esEdicion = this.idEdicion !== null;
  protected readonly volverA = this.esEdicion ? ['/archivos/bancos', this.idEdicion] : ['/archivos/bancos'];

  protected readonly describirCuenta = describirCuenta;
  protected readonly cuentas = toSignal(inject(CuentasService).todas().pipe(catchError(() => of<Cuenta[]>([]))), {
    initialValue: [] as Cuenta[],
  });
  protected readonly cargando = signal(this.esEdicion);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Cuenta guardada que ya no existe en la tabla de cuentas. */
  protected readonly cuentaInexistente = signal<number | null>(null);

  protected readonly form = this.fb.group({
    banco: ['', [Validators.required, Validators.maxLength(50)]],
    sucursal: ['', [Validators.maxLength(50)]],
    nroCuenta: ['', [Validators.maxLength(50)]],
    idCuenta: this.fb.control<number | null>(null),
  });

  constructor() {
    if (this.idEdicion !== null) {
      this.api
        .obtener(this.idEdicion)
        .pipe(takeUntilDestroyed())
        .subscribe({
          next: (b) => {
            const cuentaValida = b.idCuenta === null || b.cuenta !== null;
            this.cuentaInexistente.set(cuentaValida ? null : b.idCuenta);
            this.form.patchValue({
              banco: b.banco ?? '',
              sucursal: b.sucursal ?? '',
              nroCuenta: b.nroCuenta ?? '',
              idCuenta: cuentaValida ? b.idCuenta : null,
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

  protected invalido(): boolean {
    const control = this.form.controls.banco;
    return control.invalid && (control.touched || control.dirty);
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos = {
      banco: v.banco.trim(),
      sucursal: v.sucursal.trim() || null,
      nroCuenta: v.nroCuenta.trim() || null,
      idCuenta: v.idCuenta,
    };
    const operacion = this.idEdicion !== null ? this.api.actualizar(this.idEdicion, datos) : this.api.crear(datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (b) =>
        this.router.navigate(['/archivos/bancos', b.idBanco], {
          state: {
            mensaje: this.esEdicion ? 'Los cambios se guardaron correctamente.' : 'El banco se dio de alta correctamente.',
          },
        }),
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }
}
