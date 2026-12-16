import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroNomenclador, Practica, PracticaDatos } from './practica.model';

@Injectable({ providedIn: 'root' })
export class NomencladorService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/nomenclador`;

  listar(filtro: FiltroNomenclador): Observable<Pagina<Practica>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.idGrupo) {
      params = params.set('idGrupo', filtro.idGrupo);
    }
    if (filtro.tipoPractica) {
      params = params.set('tipoPractica', filtro.tipoPractica);
    }
    if (filtro.soloRepetidos) {
      params = params.set('repetidos', true);
    }
    return this.http.get<Pagina<Practica>>(this.url, { params });
  }

  obtener(idPractica: number): Observable<Practica> {
    return this.http.get<Practica>(`${this.url}/${idPractica}`);
  }

  crear(datos: PracticaDatos): Observable<Practica> {
    return this.http.post<Practica>(this.url, datos);
  }

  actualizar(idPractica: number, datos: PracticaDatos): Observable<Practica> {
    return this.http.put<Practica>(`${this.url}/${idPractica}`, datos);
  }

  eliminar(idPractica: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idPractica}`);
  }
}
