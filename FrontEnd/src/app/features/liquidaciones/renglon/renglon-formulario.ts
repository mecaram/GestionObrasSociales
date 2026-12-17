import { Component, ElementRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription, debounceTime, merge } from 'rxjs';
import { mensajeDeError } from '../../../shared/errores';
import { hoy } from '../../../shared/fechas';
import { formatearImporte, importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImporte } from '../../../shared/validadores';
import { MedicoResumen } from '../../medicos/medico.model';
import { CalculoRenglon, Renglon, TIPOS_CALCULO, TIPOS_PRESTACION } from '../liquidacion.model';
import { LiquidacionesService } from '../liquidaciones.service';

type CampoRenglon =
  | 'fecha'
  | 'nroDoc'
  | 'idCodigo'
  | 'nroComprobante'
  | 'idMedico'
  | 'tipoPrestacion'
  | 'tipoCalculo'
  | 'cantidad'
  | 'valorUnitario'
  | 'reintegrado';

const PATRON_DOCUMENTO = /^\d{6,10}$/;
const PATRON_CODIGO = /^\d{1,10}$/;

/**
 * Alta o modificación de un renglón. Al escribir el documento y el código muestra el beneficiario,
 * la práctica y el valor sugerido. Si el usuario no escribió un valor propio, se usa el sugerido.
 * Número de comprobante e importe reintegrado son opcionales.
 */
@Component({
  selector: 'app-renglon-formulario',
  imports: [ReactiveFormsModule],
  templateUrl: './renglon-formulario.html',
})
export class RenglonFormulario implements OnInit {
  private readonly api = inject(LiquidacionesService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly campoDocumento = viewChild<ElementRef<HTMLInputElement>>('campoDocumento');
  private readonly campoCodigo = viewChild<ElementRef<HTMLInputElement>>('campoCodigo');
  private consultaCalculo?: Subscription;

  readonly idLiquidacion = input.required<number>();
  /** Renglón a modificar; null para un alta. */
  readonly renglon = input<Renglon | null>(null);
  readonly medicos = input<MedicoResumen[]>([]);
  /** Fecha propuesta en un alta (por ejemplo, la del último renglón cargado). */
  readonly fechaInicial = input<string | null>(null);

  /** Se guardó un renglón. En un alta el formulario queda abierto para el siguiente. */
  readonly guardado = output<Renglon>();
  readonly cerrado = output<void>();

  protected readonly formatearImporte = formatearImporte;
  protected readonly tiposPrestacion = TIPOS_PRESTACION;
  protected readonly tiposCalculo = TIPOS_CALCULO;
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly ultimoGuardado = signal<string | null>(null);
  protected readonly calculo = signal<CalculoRenglon | null>(null);
  protected readonly calculando = signal(false);
  /** El usuario escribió su propio valor unitario: ya no se reemplaza por el sugerido. */
  protected readonly valorManual = signal(false);
  protected readonly esEdicion = computed(() => this.renglon() !== null);
  /** Médico guardado que no existe en la tabla de médicos. */
  protected readonly medicoInexistente = signal<number | null>(null);

  protected readonly form = this.fb.group({
    fecha: ['', [Validators.required]],
    nroDoc: ['', [Validators.required, Validators.pattern(PATRON_DOCUMENTO)]],
    idCodigo: ['', [Validators.required, Validators.pattern(PATRON_CODIGO)]],
    idMedico: this.fb.control<number | null>(null, Validators.required),
    tipoPrestacion: ['AMBULATORIO', [Validators.required]],
    tipoCalculo: this.fb.control<number>(1, Validators.required),
    cantidad: this.fb.control<number | null>(1, [Validators.required, Validators.min(1), Validators.max(9999)]),
    valorUnitario: ['', [validarImporte]],
    nroComprobante: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(2147483647)]),
    reintegrado: ['', [validarImporte]],
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });
  protected readonly importe = computed(() => {
    const { cantidad, valorUnitario } = this.valores();
    const valor = leerImporte(valorUnitario) ?? this.calculo()?.valorSugerido ?? null;
    return cantidad && valor !== null && !Number.isNaN(valor) ? cantidad * valor : null;
  });

  constructor() {
    const { nroDoc, idCodigo, tipoCalculo } = this.form.controls;
    merge(nroDoc.valueChanges, idCodigo.valueChanges, tipoCalculo.valueChanges)
      .pipe(debounceTime(400), takeUntilDestroyed())
      .subscribe(() => this.calcular());
  }

  ngOnInit(): void {
    const r = this.renglon();
    if (r) {
      const medicoValido = r.medico !== null;
      this.medicoInexistente.set(medicoValido ? null : r.idMedico);
      this.valorManual.set(true);
      this.form.reset(
        {
          fecha: r.fecha ?? '',
          nroDoc: r.nroDoc ?? '',
          idCodigo: r.idCodigo ?? '',
          idMedico: medicoValido ? r.idMedico : null,
          tipoPrestacion: r.tipoPrestacion ?? '',
          tipoCalculo: r.tipoCalculo ?? 1,
          cantidad: r.cantidad ?? 1,
          valorUnitario: importeParaEditar(r.valorUnitario),
          nroComprobante: r.nroComprobante,
          reintegrado: importeParaEditar(r.reintegrado),
        },
        { emitEvent: false },
      );
      this.calcular();
    } else {
      this.form.controls.fecha.setValue(this.fechaInicial() ?? hoy());
      setTimeout(() => this.campoDocumento()?.nativeElement.focus());
    }
  }

  protected invalido(campo: CampoRenglon): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }

  protected alEscribirValor(): void {
    this.valorManual.set(this.form.controls.valorUnitario.value.trim() !== '');
  }

  protected usarSugerido(): void {
    const sugerido = this.calculo()?.valorSugerido;
    if (sugerido !== undefined) {
      this.form.controls.valorUnitario.setValue(importeParaEditar(sugerido));
      this.valorManual.set(false);
    }
  }

  protected guardar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const v = this.form.getRawValue();
    const datos = {
      fecha: v.fecha,
      nroDoc: v.nroDoc.trim(),
      idCodigo: v.idCodigo.trim(),
      idMedico: v.idMedico!,
      tipoPrestacion: v.tipoPrestacion,
      tipoCalculo: v.tipoCalculo,
      cantidad: v.cantidad!,
      valorUnitario: leerImporte(v.valorUnitario),
      nroComprobante: v.nroComprobante,
      reintegrado: leerImporte(v.reintegrado),
    };
    const r = this.renglon();
    const operacion = r
      ? this.api.actualizarRenglon(this.idLiquidacion(), r.idRenglon, datos)
      : this.api.crearRenglon(this.idLiquidacion(), datos);

    this.guardando.set(true);
    this.error.set(null);
    operacion.subscribe({
      next: (guardado) => {
        this.guardando.set(false);
        this.guardado.emit(guardado);
        if (!r) {
          this.prepararSiguiente(guardado);
        }
      },
      error: (err) => {
        this.error.set(mensajeDeError(err));
        this.guardando.set(false);
      },
    });
  }

  /** Deja fecha, beneficiario, médico y tipos para cargar otra práctica del mismo paciente. */
  private prepararSiguiente(guardado: Renglon): void {
    this.ultimoGuardado.set(
      `Se agregó ${guardado.idCodigo ?? ''} ${guardado.practica ?? ''} a ${guardado.beneficiario ?? guardado.nroDoc ?? ''}.`,
    );
    this.form.controls.idCodigo.reset('');
    this.form.controls.cantidad.reset(1);
    this.form.controls.valorUnitario.reset('');
    this.form.controls.nroComprobante.reset(null);
    this.form.controls.reintegrado.reset('');
    this.valorManual.set(false);
    this.calculo.update((c) => (c ? { ...c, practica: null, grupo: null, valorSugerido: 0 } : c));
    setTimeout(() => this.campoCodigo()?.nativeElement.focus());
  }

  private calcular(): void {
    const { nroDoc, idCodigo, tipoCalculo } = this.form.getRawValue();
    const documento = PATRON_DOCUMENTO.test(nroDoc.trim()) ? nroDoc.trim() : '';
    const codigo = PATRON_CODIGO.test(idCodigo.trim()) ? idCodigo.trim() : '';

    this.consultaCalculo?.unsubscribe();
    if (!documento && !codigo) {
      this.calculo.set(null);
      return;
    }

    this.calculando.set(true);
    this.consultaCalculo = this.api.calcular(documento, codigo, tipoCalculo).subscribe({
      next: (c) => {
        this.calculo.set(c);
        this.calculando.set(false);
        if (!this.valorManual()) {
          this.form.controls.valorUnitario.setValue(c.practica ? importeParaEditar(c.valorSugerido) : '');
        }
      },
      error: () => {
        this.calculo.set(null);
        this.calculando.set(false);
      },
    });
  }
}
