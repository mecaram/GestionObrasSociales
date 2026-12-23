import { Component, ElementRef, OnInit, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Subscription, debounceTime, merge } from 'rxjs';
import { RouterLink } from '@angular/router';
import { DialogoConfirmacion } from '../../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { mensajeDeError } from '../../../shared/errores';
import { hoy } from '../../../shared/fechas';
import { formatearImporte, importeParaEditar, leerImporte } from '../../../shared/importes';
import { validarImportePositivo } from '../../../shared/validadores';
import { Beneficiario } from '../../beneficiarios/beneficiario.model';
import { BeneficiariosService } from '../../beneficiarios/beneficiarios.service';
import { CierresService } from '../../cierres/cierres.service';
import { Medico } from '../../medicos/medico.model';
import { MedicosService } from '../../medicos/medicos.service';
import { MetodoPago } from '../../metodos-de-pago/metodo-pago.model';
import { NomencladorService } from '../../nomenclador/nomenclador.service';
import { Practica } from '../../nomenclador/practica.model';
import { CalculoRenglon, Renglon, TIPOS_CALCULO, TIPOS_PRESTACION } from '../liquidacion.model';
import { LiquidacionesService } from '../liquidaciones.service';
import { BuscadorSugerencias, MAX_SUGERENCIAS, tieneLetras } from './buscador-sugerencias';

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
  | 'reintegrado'
  | 'idMetodoPago';

const PATRON_DOCUMENTO = /^\d{6,10}$/;
const PATRON_CODIGO = /^\d{1,10}$/;

/**
 * Alta o modificación de un renglón. El beneficiario se busca por DNI o por apellido y nombre, y la
 * práctica por código o por nombre (con lista de sugerencias). Con el documento y el código elegidos
 * muestra el beneficiario, la práctica y el valor sugerido. Si el usuario no escribió un valor propio, se usa el sugerido.
 * El médico se busca por apellido y nombre.
 * Número de comprobante, comprobante parcial (falso por defecto), importe reintegrado y método de pago son opcionales.
 */
@Component({
  selector: 'app-renglon-formulario',
  imports: [ReactiveFormsModule, RouterLink, DialogoConfirmacion],
  templateUrl: './renglon-formulario.html',
})
export class RenglonFormulario implements OnInit {
  private readonly api = inject(LiquidacionesService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly beneficiarios = inject(BeneficiariosService);
  private readonly nomenclador = inject(NomencladorService);
  private readonly medicosApi = inject(MedicosService);
  private readonly cierres = inject(CierresService);
  private readonly campoDocumento = viewChild<ElementRef<HTMLInputElement>>('campoDocumento');
  private readonly campoCodigo = viewChild<ElementRef<HTMLInputElement>>('campoCodigo');
  private readonly campoMedico = viewChild<ElementRef<HTMLInputElement>>('campoMedico');
  private readonly campoPrestacion = viewChild<ElementRef<HTMLSelectElement>>('campoPrestacion');
  private readonly confirmacion = viewChild.required(DialogoConfirmacion);
  private readonly dialogoGuardado = viewChild<ElementRef<HTMLDialogElement>>('dialogoGuardado');
  private consultaCalculo?: Subscription;

  readonly idLiquidacion = input.required<number>();
  /** Renglón a modificar; null para un alta. */
  readonly renglon = input<Renglon | null>(null);
  readonly metodosPago = input<MetodoPago[]>([]);
  /**
   * En un alta, último detalle cargado en la liquidación: se proponen su fecha, beneficiario, médico,
   * prestación, tipo de cálculo y método de pago. Práctica, cantidad, valor, comprobante y reintegro quedan vacíos.
   */
  readonly renglonBase = input<Renglon | null>(null);

  /** Se guardó un renglón. En un alta el formulario queda abierto para el siguiente. */
  readonly guardado = output<Renglon>();
  readonly cerrado = output<void>();

  protected readonly formatearImporte = formatearImporte;
  protected readonly tiposPrestacion = TIPOS_PRESTACION;
  protected readonly tiposCalculo = TIPOS_CALCULO;
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Último renglón agregado: si tiene importe reintegrado se ofrece su orden de pago. */
  protected readonly renglonGuardado = signal<Renglon | null>(null);
  protected readonly calculo = signal<CalculoRenglon | null>(null);
  protected readonly calculando = signal(false);
  /** El usuario escribió su propio valor unitario: ya no se reemplaza por el sugerido. */
  protected readonly valorManual = signal(false);
  protected readonly esEdicion = computed(() => this.renglon() !== null);
  /** Médico guardado que no existe en la tabla de médicos. */
  protected readonly medicoInexistente = signal<number | null>(null);
  /** Método de pago guardado que no existe en la tabla de métodos de pago. */
  protected readonly metodoInexistente = signal<number | null>(null);
  /** Alta: motivo por el que no hay un cierre activo. Sin él la API no agrega el detalle. */
  protected readonly errorCierre = signal<string | null>(null);

  protected readonly form = this.fb.group({
    fecha: ['', [Validators.required]],
    nroDoc: ['', [Validators.required, Validators.pattern(PATRON_DOCUMENTO)]],
    idCodigo: ['', [Validators.required, Validators.pattern(PATRON_CODIGO)]],
    idMedico: this.fb.control<number | null>(null, Validators.required),
    /** Texto del buscador de médico; el que se guarda es idMedico. */
    textoMedico: [''],
    tipoPrestacion: ['AMBULATORIO', [Validators.required]],
    tipoCalculo: this.fb.control<number>(1, Validators.required),
    cantidad: this.fb.control<number | null>(1, [Validators.required, Validators.min(1), Validators.max(9999)]),
    valorUnitario: ['', [validarImportePositivo]],
    nroComprobante: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(2147483647)]),
    comprobanteParcial: [false],
    reintegrado: ['', [validarImportePositivo]],
    idMetodoPago: this.fb.control<number | null>(null),
  });

  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.value });

  /** Beneficiario por apellido y nombre: al elegirlo, el campo queda con su DNI y se pasa a la práctica. */
  protected readonly buscadorBeneficiario = new BuscadorSugerencias<Beneficiario>(
    this.form.controls.nroDoc,
    (texto) => this.beneficiarios.listar({ busqueda: texto, pagina: 1, tamanioPagina: MAX_SUGERENCIAS }),
    (b) => {
      this.form.controls.nroDoc.setValue(b.nroDoc);
      this.campoCodigo()?.nativeElement.focus();
    },
  );

  /** Práctica por nombre: al elegirla, el campo queda con su código y se pasa al médico. */
  protected readonly buscadorPractica = new BuscadorSugerencias<Practica>(
    this.form.controls.idCodigo,
    (texto) => this.nomenclador.listar({ busqueda: texto, pagina: 1, tamanioPagina: MAX_SUGERENCIAS }),
    (p) => {
      this.form.controls.idCodigo.setValue(p.codigo ?? '');
      this.campoMedico()?.nativeElement.focus();
    },
  );

  /** Médico por apellido y nombre: al elegirlo, el campo queda con su nombre y se pasa a la prestación. */
  protected readonly buscadorMedico = new BuscadorSugerencias<Medico>(
    this.form.controls.textoMedico,
    (texto) => this.medicosApi.listar({ busqueda: texto, pagina: 1, tamanioPagina: MAX_SUGERENCIAS }),
    (m) => {
      this.mostrarMedico(m.idMedico, m.nombre);
      this.campoPrestacion()?.nativeElement.focus();
    },
  );

  /** El campo tiene letras: se busca por nombre en vez de por número. */
  protected readonly beneficiarioPorNombre = computed(() => tieneLetras(this.valores().nroDoc));
  protected readonly practicaPorNombre = computed(() => tieneLetras(this.valores().idCodigo));
  protected readonly importe = computed(() => {
    const { cantidad, valorUnitario } = this.valores();
    const c = this.calculo();
    const valor = leerImporte(valorUnitario) ?? (c?.practica ? c.valorSugerido : null);
    return cantidad && valor !== null && !Number.isNaN(valor) ? cantidad * valor : null;
  });

  constructor() {
    const { nroDoc, idCodigo, tipoCalculo } = this.form.controls;
    merge(nroDoc.valueChanges, idCodigo.valueChanges, tipoCalculo.valueChanges)
      .pipe(debounceTime(400), takeUntilDestroyed())
      .subscribe(() => this.calcular());

    // Si el usuario cambia el texto del médico elegido, el médico deja de estar elegido hasta que elija otro.
    this.form.controls.textoMedico.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      if (this.form.controls.idMedico.value !== null) {
        this.form.controls.idMedico.setValue(null);
      }
    });
  }

  /** Deja elegido el médico y muestra su nombre sin disparar una nueva búsqueda. */
  private mostrarMedico(idMedico: number | null, nombre: string | null): void {
    this.form.controls.idMedico.setValue(idMedico);
    this.form.controls.textoMedico.setValue(idMedico !== null ? (nombre ?? `Código ${idMedico}`) : '', { emitEvent: false });
  }

  ngOnInit(): void {
    const r = this.renglon();
    if (r) {
      const medicoValido = r.medico !== null;
      this.medicoInexistente.set(medicoValido ? null : r.idMedico);
      const metodoValido = r.idMetodoPago === null || r.metodoPago !== null;
      this.metodoInexistente.set(metodoValido ? null : r.idMetodoPago);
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
          comprobanteParcial: r.comprobanteParcial,
          reintegrado: importeParaEditar(r.reintegrado),
          idMetodoPago: metodoValido ? r.idMetodoPago : null,
        },
        { emitEvent: false },
      );
      this.mostrarMedico(medicoValido ? r.idMedico : null, r.medico);
      this.calcular();
    } else {
      this.proponerDesde(this.renglonBase());
      this.cierres.activo().subscribe({ error: (err) => this.errorCierre.set(mensajeDeError(err)) });
    }
  }


  /** Alta: copia del último detalle los datos que suelen repetirse y deja el foco en el primer campo a completar. */
  private proponerDesde(base: Renglon | null): void {
    if (!base) {
      this.form.controls.fecha.setValue(hoy());
      setTimeout(() => this.campoDocumento()?.nativeElement.focus());
      return;
    }

    // Médico o método de pago que ya no existen en sus tablas no se proponen.
    this.form.patchValue({
      fecha: base.fecha ?? hoy(),
      nroDoc: base.nroDoc ?? '',
      tipoPrestacion: base.tipoPrestacion ?? 'AMBULATORIO',
      tipoCalculo: base.tipoCalculo ?? 1,
      idMetodoPago: base.metodoPago !== null ? base.idMetodoPago : null,
    });
    this.mostrarMedico(base.medico !== null ? base.idMedico : null, base.medico);
    setTimeout(() => (base.nroDoc ? this.campoCodigo() : this.campoDocumento())?.nativeElement.focus());
  }
  /** Botón X del beneficiario: borra el DNI o el texto y deja el campo listo para buscar otro. */
  protected limpiarBeneficiario(): void {
    this.form.controls.nroDoc.setValue('');
    this.buscadorBeneficiario.cerrar();
    this.campoDocumento()?.nativeElement.focus();
  }

  /** Botón X de la práctica: borra el código o el texto y deja el campo listo para buscar otra. */
  protected limpiarPractica(): void {
    this.form.controls.idCodigo.setValue('');
    this.buscadorPractica.cerrar();
    this.campoCodigo()?.nativeElement.focus();
  }

  /** Botón X del médico: quita el elegido (o el texto escrito) y deja el campo listo para buscar otro. */
  protected limpiarMedico(): void {
    this.form.controls.idMedico.setValue(null);
    this.form.controls.textoMedico.setValue('');
    this.buscadorMedico.cerrar();
    this.campoMedico()?.nativeElement.focus();
  }

  protected invalido(campo: CampoRenglon): boolean {
    const control = this.form.controls[campo];
    return control.invalid && (control.touched || control.dirty);
  }


  protected urlOrdenPago(renglon: Renglon): string {
    return this.api.urlOrdenPago(this.idLiquidacion(), renglon.idRenglon);
  }

  protected cerrarDialogoGuardado(): void {
    this.dialogoGuardado()?.nativeElement.close();
  }

  /** Al cerrar el aviso (botón, descarga o Escape) se sigue cargando: foco en la práctica. */
  protected alCerrarDialogoGuardado(): void {
    setTimeout(() => this.campoCodigo()?.nativeElement.focus());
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

  /** Antes de validar y guardar, pide confirmación en un diálogo modal. */
  protected async guardar(): Promise<void> {
    if (this.guardando()) {
      return;
    }
    const confirmado = await this.confirmacion().abrir(
      this.esEdicion()
        ? { titulo: 'Guardar cambios', mensaje: '¿Desea guardar los cambios del detalle?', textoConfirmar: 'Guardar cambios' }
        : { titulo: 'Agregar detalle', mensaje: '¿Desea agregar el detalle a la liquidación?', textoConfirmar: 'Agregar detalle' },
    );
    if (confirmado) {
      this.validarYGuardar();
    }
  }

  private validarYGuardar(): void {
    // Valor unitario vacío: se usa el sugerido, que tampoco puede ser cero.
    const { valorUnitario } = this.form.controls;
    const sugerido = this.calculo();
    if (valorUnitario.value.trim() === '' && sugerido?.practica && sugerido.valorSugerido <= 0) {
      valorUnitario.setErrors({ sinValorSugerido: true });
    }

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
      comprobanteParcial: v.comprobanteParcial,
      reintegrado: leerImporte(v.reintegrado),
      idMetodoPago: v.idMetodoPago,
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

  /** Deja fecha, beneficiario, médico, tipos y método de pago para cargar otra práctica del mismo paciente. */
  private prepararSiguiente(guardado: Renglon): void {
    this.renglonGuardado.set(guardado);
    this.form.controls.idCodigo.reset('');
    this.form.controls.cantidad.reset(1);
    this.form.controls.valorUnitario.reset('');
    this.form.controls.nroComprobante.reset(null);
    this.form.controls.comprobanteParcial.reset(false);
    this.form.controls.reintegrado.reset('');
    this.valorManual.set(false);
    this.calculo.update((c) => (c ? { ...c, practica: null, grupo: null, valorSugerido: 0 } : c));
    this.dialogoGuardado()?.nativeElement.showModal();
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
