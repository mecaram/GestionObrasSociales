import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroGrupos, Grupo, GrupoDatos, GrupoResumen } from './grupo.model';

@Injectable({ providedIn: 'root' })
export class GruposService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/grupos`;

  /** Los tipos son fijos (Ambulatorio, Internación, Odontología): se piden una vez. */
  private tipos$?: Observable<string[]>;

  /** Lista completa para desplegables (por ejemplo, en el Nomenclador). Se descarta al modificar grupos. */
  private todos$?: Observable<GrupoResumen[]>;

  listar(filtro: FiltroGrupos): Observable<Pagina<Grupo>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.tipo) {
      params = params.set('tipo', filtro.tipo);
    }
    return this.http.get<Pagina<Grupo>>(this.url, { params });
  }

  tipos(): Observable<string[]> {
    return (this.tipos$ ??= this.http
      .get<string[]>(`${this.url}/tipos`)
      .pipe(shareReplay({ bufferSize: 1, refCount: false })));
  }

  todos(): Observable<GrupoResumen[]> {
    return (this.todos$ ??= this.http
      .get<GrupoResumen[]>(`${this.url}/todos`)
      .pipe(shareReplay({ bufferSize: 1, refCount: false })));
  }

  obtener(idGrupo: number): Observable<Grupo> {
    return this.http.get<Grupo>(`${this.url}/${idGrupo}`);
  }

  crear(datos: GrupoDatos): Observable<Grupo> {
    return this.http.post<Grupo>(this.url, datos).pipe(tap(() => this.descartarLista()));
  }

  actualizar(idGrupo: number, datos: GrupoDatos): Observable<Grupo> {
    return this.http.put<Grupo>(`${this.url}/${idGrupo}`, datos).pipe(tap(() => this.descartarLista()));
  }

  eliminar(idGrupo: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idGrupo}`).pipe(tap(() => this.descartarLista()));
  }

  private descartarLista(): void {
    this.todos$ = undefined;
  }
}

