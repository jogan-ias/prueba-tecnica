import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { NuevaRecepcion, PaginaRecepciones, Recepcion } from './recepcion.modelo';

const URL = '/api/v1/recepciones';

@Injectable({ providedIn: 'root' })
export class RecepcionesApi {
  private readonly http = inject(HttpClient);

  registrar(recepcion: NuevaRecepcion, claveIdempotencia: string): Observable<Recepcion> {
    return this.http.post<Recepcion>(URL, recepcion, {
      headers: { 'Idempotency-Key': claveIdempotencia },
    });
  }

  /** Recepciones del día actual del centro del operario (el servidor decide el día y el centro). */
  listar(pagina: number, tamano: number): Observable<PaginaRecepciones> {
    const params = new HttpParams().set('pagina', pagina).set('tamano', tamano);
    return this.http.get<PaginaRecepciones>(URL, { params });
  }
}
