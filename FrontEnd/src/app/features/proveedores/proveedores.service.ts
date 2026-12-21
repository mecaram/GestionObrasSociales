import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, shareReplay, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { FiltroProveedores, Proveedor, ProveedorDatos } from './proveedor.model';

@Injectable({ providedIn: 'root' })
export class ProveedoresService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/proveedores`;

  /** Lista completa para desplegables. Se descarta al modificar proveedores. */
  private todos$?: Observable<Proveedor[]>;

  listar(filtro: FiltroProveedores): Observable<Pagina<Proveedor>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    return this.http.get<Pagina<Proveedor>>(this.url, { params });
  }

  todos(): Observable<Proveedor[]> {
    return (this.todos$ ??= this.http
      .get<Proveedor[]>(`${this.url}/todos`)
      .pipe(shareReplay({ bufferSize: 1, refCount: false })));
  }

  obtener(idProveedor: number): Observable<Proveedor> {
    return this.http.get<Proveedor>(`${this.url}/${idProveedor}`);
  }

  crear(datos: ProveedorDatos): Observable<Proveedor> {
    return this.http.post<Proveedor>(this.url, datos).pipe(tap(() => this.descartarLista()));
  }

  actualizar(idProveedor: number, datos: ProveedorDatos): Observable<Proveedor> {
    return this.http
      .put<Proveedor>(`${this.url}/${idProveedor}`, datos)
      .pipe(tap(() => this.descartarLista()));
  }

  eliminar(idProveedor: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idProveedor}`).pipe(tap(() => this.descartarLista()));
  }

  private descartarLista(): void {
    this.todos$ = undefined;
  }
}
