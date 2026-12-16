import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroNomencladorOdontologico, PracticaOdontologica, PracticaOdontologicaDatos } from './practica-odontologica.model';

@Injectable({ providedIn: 'root' })
export class NomencladorOdontologicoService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/nomenclador-odontologico`;

  listar(filtro: FiltroNomencladorOdontologico): Observable<Pagina<PracticaOdontologica>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    return this.http.get<Pagina<PracticaOdontologica>>(this.url, { params });
  }

  obtener(idPractica: number): Observable<PracticaOdontologica> {
    return this.http.get<PracticaOdontologica>(`${this.url}/${idPractica}`);
  }

  crear(datos: PracticaOdontologicaDatos): Observable<PracticaOdontologica> {
    return this.http.post<PracticaOdontologica>(this.url, datos);
  }

  actualizar(idPractica: number, datos: PracticaOdontologicaDatos): Observable<PracticaOdontologica> {
    return this.http.put<PracticaOdontologica>(`${this.url}/${idPractica}`, datos);
  }

  eliminar(idPractica: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idPractica}`);
  }
}
