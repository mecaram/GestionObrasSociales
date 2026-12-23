import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { parametrosDeListado } from '../../shared/orden/orden-listado';
import { Pagina } from '../../shared/pagina';
import { PrestadoresService } from '../prestadores/prestadores.service';
import {
  CalculoRenglon,
  FiltroLiquidaciones,
  Liquidacion,
  LiquidacionDatos,
  Prestador,
  Renglon,
  RenglonDatos,
} from './liquidacion.model';

@Injectable({ providedIn: 'root' })
export class LiquidacionesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/liquidaciones`;
  private readonly prestadoresService = inject(PrestadoresService);

  listar(filtro: FiltroLiquidaciones): Observable<Pagina<Liquidacion>> {
    let params = parametrosDeListado(filtro);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.anio) {
      params = params.set('anio', filtro.anio);
    }
    if (filtro.idPrestador) {
      params = params.set('idPrestador', filtro.idPrestador);
    }
    return this.http.get<Pagina<Liquidacion>>(this.url, { params });
  }

  anios(): Observable<number[]> {
    return this.http.get<number[]>(`${this.url}/anios`);
  }

  /** Viene de Prestadores, que descarta la lista guardada cuando se modifica un prestador. */
  prestadores(): Observable<Prestador[]> {
    return this.prestadoresService.todos();
  }

  obtener(idLiquidacion: number): Observable<Liquidacion> {
    return this.http.get<Liquidacion>(`${this.url}/${idLiquidacion}`);
  }

  /** Dirección de la planilla Excel de la liquidación (la API la devuelve como archivo para descargar). */
  urlExcel(idLiquidacion: number): string {
    return `${this.url}/${idLiquidacion}/excel`;
  }

  /** Dirección de la orden de pago en PDF del reintegro de un renglón (solo si tiene importe reintegrado). */
  urlOrdenPago(idLiquidacion: number, idRenglon: number): string {
    return `${this.url}/${idLiquidacion}/renglones/${idRenglon}/orden-pago`;
  }

  crear(datos: LiquidacionDatos): Observable<Liquidacion> {
    return this.http.post<Liquidacion>(this.url, datos);
  }

  actualizar(idLiquidacion: number, datos: LiquidacionDatos): Observable<Liquidacion> {
    return this.http.put<Liquidacion>(`${this.url}/${idLiquidacion}`, datos);
  }

  /** Borra la liquidación con todos sus renglones. */
  eliminar(idLiquidacion: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idLiquidacion}`);
  }

  renglones(idLiquidacion: number, busqueda?: string): Observable<Renglon[]> {
    const params = busqueda?.trim() ? new HttpParams().set('busqueda', busqueda.trim()) : undefined;
    return this.http.get<Renglon[]>(`${this.url}/${idLiquidacion}/renglones`, { params });
  }

  /** Beneficiario, práctica y valor sugerido para un renglón, sin guardar nada. */
  calcular(nroDoc: string, codigo: string, tipoCalculo: number): Observable<CalculoRenglon> {
    const params = new HttpParams().set('nroDoc', nroDoc).set('codigo', codigo).set('tipoCalculo', tipoCalculo);
    return this.http.get<CalculoRenglon>(`${this.url}/calculo`, { params });
  }

  crearRenglon(idLiquidacion: number, datos: RenglonDatos): Observable<Renglon> {
    return this.http.post<Renglon>(`${this.url}/${idLiquidacion}/renglones`, datos);
  }

  actualizarRenglon(idLiquidacion: number, idRenglon: number, datos: RenglonDatos): Observable<Renglon> {
    return this.http.put<Renglon>(`${this.url}/${idLiquidacion}/renglones/${idRenglon}`, datos);
  }

  eliminarRenglon(idLiquidacion: number, idRenglon: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idLiquidacion}/renglones/${idRenglon}`);
  }
}
