import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed, fakeAsync, flush, tick } from '@angular/core/testing';
import {
  ESPERA_BASE_MS,
  EnvioRecepcionService,
  ResultadoEnvio,
  TIEMPO_ESPERA_MS,
} from './envio-recepcion.service';
import { NuevaRecepcion, Recepcion } from './recepcion.modelo';

const URL = '/api/v1/recepciones';
const CUERPO: NuevaRecepcion = {
  cedula_productor: '91234518',
  peso_bruto_kg: 120,
  humedad_pct: 9.5,
  fecha_hora_pesaje: '2026-11-19T09:40:00-05:00',
};
const RECEPCION = {
  id: 'r-1',
  estado: 'ACEPTADA',
  valor_a_pagar_cop: 1_753_885,
} as Recepcion;

describe('EnvioRecepcionService (idempotencia en el cliente)', () => {
  let servicio: EnvioRecepcionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    servicio = TestBed.inject(EnvioRecepcionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function capturar(promesa: Promise<ResultadoEnvio>): {
    valor?: ResultadoEnvio;
  } {
    const caja: { valor?: ResultadoEnvio } = {};
    void promesa.then((v) => (caja.valor = v));
    return caja;
  }

  const fallaDeRed = { status: 0, statusText: 'Unknown Error' };

  it('envía la clave de idempotencia y devuelve la recepción', fakeAsync(() => {
    const r = capturar(servicio.enviar(CUERPO));
    const req = http.expectOne(URL);
    expect(req.request.headers.get('Idempotency-Key')).toMatch(
      /^[0-9a-f-]{36}$/,
    );
    expect(req.request.body).toEqual(CUERPO);
    req.flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();
    expect(r.valor).toEqual({ tipo: 'registrada', recepcion: RECEPCION });
    expect(servicio.sinConfirmar()).toBeFalse();
  }));

  it('reintenta automáticamente con la MISMA clave cuando la red falla', fakeAsync(() => {
    const r = capturar(servicio.enviar(CUERPO));
    const primera = http.expectOne(URL);
    const clave = primera.request.headers.get('Idempotency-Key');
    primera.flush(null, fallaDeRed);

    tick(ESPERA_BASE_MS);
    const segunda = http.expectOne(URL);
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(clave);
    segunda.flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();

    expect(r.valor?.tipo).toBe('registrada');
  }));

  it('si se agotan los reintentos, queda sin confirmar y el reintento manual usa la misma clave', fakeAsync(() => {
    const r = capturar(servicio.enviar(CUERPO));
    // Primer intento + 2 reintentos automáticos, todos sin respuesta.
    const primera = http.expectOne(URL);
    const clave = primera.request.headers.get('Idempotency-Key');
    primera.flush(null, fallaDeRed);
    tick(ESPERA_BASE_MS);
    http.expectOne(URL).flush(null, fallaDeRed);
    tick(ESPERA_BASE_MS * 2);
    http.expectOne(URL).flush(null, fallaDeRed);
    flush();

    expect(r.valor).toEqual({ tipo: 'sin-confirmar' });
    expect(servicio.sinConfirmar()).toBeTrue();
    expect(() => servicio.enviar(CUERPO)).toThrowError(/sin confirmar/);

    const manual = capturar(servicio.reintentar());
    const req = http.expectOne(URL);
    expect(req.request.headers.get('Idempotency-Key')).toBe(clave);
    expect(req.request.body).toEqual(CUERPO);
    req.flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();

    expect(manual.valor?.tipo).toBe('registrada');
    expect(servicio.sinConfirmar()).toBeFalse();
  }));

  it('trata la falta de respuesta dentro del tiempo de espera como "sin confirmar"', fakeAsync(() => {
    const r = capturar(servicio.enviar(CUERPO));
    http.expectOne(URL);
    tick(TIEMPO_ESPERA_MS);
    tick(ESPERA_BASE_MS);
    http.expectOne(URL);
    tick(TIEMPO_ESPERA_MS);
    tick(ESPERA_BASE_MS * 2);
    http.expectOne(URL);
    tick(TIEMPO_ESPERA_MS);
    flush();
    expect(r.valor).toEqual({ tipo: 'sin-confirmar' });
  }));

  it('un 400 no se reintenta, devuelve los errores por campo y la próxima entrega usa otra clave', fakeAsync(() => {
    const r = capturar(servicio.enviar(CUERPO));
    const req = http.expectOne(URL);
    const clave = req.request.headers.get('Idempotency-Key');
    req.flush(
      {
        errores: [
          {
            campo: 'peso_bruto_kg',
            mensaje: 'El peso bruto admite máximo 2 decimales.',
          },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    flush();

    expect(r.valor).toEqual({
      tipo: 'rechazada',
      errores: [
        {
          campo: 'peso_bruto_kg',
          mensaje: 'El peso bruto admite máximo 2 decimales.',
        },
      ],
    });
    http.expectNone(URL);

    void servicio.enviar(CUERPO);
    const nueva = http.expectOne(URL);
    expect(nueva.request.headers.get('Idempotency-Key')).not.toBe(clave);
    nueva.flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();
  }));

  it('cada entrega nueva usa una clave distinta', fakeAsync(() => {
    void servicio.enviar(CUERPO);
    const a = http.expectOne(URL);
    const claveA = a.request.headers.get('Idempotency-Key');
    a.flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();

    void servicio.enviar(CUERPO);
    const b = http.expectOne(URL);
    expect(b.request.headers.get('Idempotency-Key')).not.toBe(claveA);
    b.flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();
  }));
});
