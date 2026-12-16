import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pagina } from '../../shared/pagina';
import { CategoriasService } from '../categorias/categorias.service';
import { EspecialidadesService } from '../especialidades/especialidades.service';
import { Categoria, Especialidad, FiltroMedicos, Medico, MedicoDatos } from './medico.model';

@Injectable({ providedIn: 'root' })
export class MedicosService {
  private readonly http = inject(HttpClient);
  private readonly especialidadesService = inject(EspecialidadesService);
  private readonly categoriasService = inject(CategoriasService);
  private readonly url = `${environment.apiUrl}/api/medicos`;

  listar(filtro: FiltroMedicos): Observable<Pagina<Medico>> {
    let params = new HttpParams().set('pagina', filtro.pagina).set('tamanioPagina', filtro.tamanioPagina);
    if (filtro.busqueda?.trim()) {
      params = params.set('busqueda', filtro.busqueda.trim());
    }
    if (filtro.idEspecialidad) {
      params = params.set('idEspecialidad', filtro.idEspecialidad);
    }
    if (filtro.idCategoria) {
      params = params.set('idCategoria', filtro.idCategoria);
    }
    return this.http.get<Pagina<Medico>>(this.url, { params });
  }

  obtener(idMedico: number): Observable<Medico> {
    return this.http.get<Medico>(`${this.url}/${idMedico}`);
  }

  crear(datos: MedicoDatos): Observable<Medico> {
    return this.http.post<Medico>(this.url, datos);
  }

  actualizar(idMedico: number, datos: MedicoDatos): Observable<Medico> {
    return this.http.put<Medico>(`${this.url}/${idMedico}`, datos);
  }

  eliminar(idMedico: number): Observable<void> {
    return this.http.delete<void>(`${this.url}/${idMedico}`);
  }

  /** Viene de Especialidades, que descarta la lista guardada cuando se modifica una especialidad. */
  especialidades(): Observable<Especialidad[]> {
    return this.especialidadesService.todas();
  }

  categorias(): Observable<Categoria[]> {
    return this.categoriasService.todas();
  }
}
