import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';

/** Respuesta de GET /api/health. */
interface HealthResponse {
  estado: string;
  api: boolean;
  baseDeDatos: boolean;
  fechaHoraUtc: string;
}

/** Estado que muestra la interfaz. baseDeDatos es null si la API no respondió. */
export interface HealthStatus {
  api: boolean;
  baseDeDatos: boolean | null;
}

@Injectable({
  providedIn: 'root',
})
export class HealthService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/api/health`;

  check(): Observable<HealthStatus> {
    return this.http.get<HealthResponse>(this.url).pipe(
      timeout(10000),
      map((r) => ({ api: r.api, baseDeDatos: r.baseDeDatos })),
      catchError((error: unknown) => {
        // 503: la API responde pero no conecta con la base.
        if (error instanceof HttpErrorResponse && error.status === 503 && error.error) {
          const body = error.error as HealthResponse;
          return of({ api: true, baseDeDatos: body.baseDeDatos ?? false });
        }
        // Sin respuesta, timeout u otro error: la API no está disponible.
        return of({ api: false, baseDeDatos: null });
      }),
    );
  }
}
