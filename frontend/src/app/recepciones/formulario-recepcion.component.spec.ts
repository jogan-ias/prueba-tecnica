import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import {
  ComponentFixture,
  TestBed,
  fakeAsync,
  flush,
  tick,
} from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { providePrimeNG } from 'primeng/config';
import { CONFIG_PRIMENG } from '../tema';
import { ESPERA_BASE_MS } from './envio-recepcion.service';
import {
  FormularioEntrega,
  FormularioRecepcionComponent,
} from './formulario-recepcion.component';
import { Recepcion } from './recepcion.modelo';

const URL = '/api/v1/recepciones';
const RECEPCION = {
  id: 'r-1',
  productor: {
    codigo: 'PR-0102',
    nombre: 'Ernesto Gómez Ardila',
    cedula_enmascarada: 'XXXX4518',
  },
  estado: 'ACEPTADA',
  valor_a_pagar_cop: 1_753_885,
} as Recepcion;

describe('FormularioRecepcionComponent', () => {
  let fixture: ComponentFixture<FormularioRecepcionComponent>;
  let http: HttpTestingController;
  let el: HTMLElement;
  let form: FormularioEntrega;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [FormularioRecepcionComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        providePrimeNG(CONFIG_PRIMENG),
      ],
    });
    fixture = TestBed.createComponent(FormularioRecepcionComponent);
    http = TestBed.inject(HttpTestingController);
    el = fixture.nativeElement;
    form = fixture.componentInstance['form'];
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  /** El <input> real de cada campo (PrimeNG lo renderiza con el inputId). */
  const campo = (id: string) =>
    el.querySelector<HTMLInputElement>(`input#${id}`)!;

  function enviar(): void {
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(
      new Event('submit'),
    );
    fixture.detectChanges();
  }

  function llenarValido(): void {
    form.patchValue({ cedula: '91234518', peso: 120, humedad: 9.5 });
    fixture.detectChanges();
  }

  it('usa componentes de PrimeNG para cada campo', () => {
    expect(el.querySelector('input#cedula[pinputtext]')).not.toBeNull();
    expect(el.querySelector('p-inputnumber input#peso')).not.toBeNull();
    expect(el.querySelector('p-inputnumber input#humedad')).not.toBeNull();
    expect(el.querySelector('p-datepicker input#fechaPesaje')).not.toBeNull();
  });

  it('por defecto propone la hora actual como hora de pesaje', () => {
    const valor = form.controls.fechaPesaje.value as Date;
    expect(Math.abs(Date.now() - valor.getTime())).toBeLessThan(2 * 60_000);
  });

  it('la cédula solo admite dígitos al escribir (pKeyFilter)', () => {
    const evento = new KeyboardEvent('keypress', {
      key: 'a',
      cancelable: true,
    });
    campo('cedula').dispatchEvent(evento);
    expect(evento.defaultPrevented).toBeTrue();
  });

  it('no envía y señala cada campo inválido, enlazando el error con aria-describedby', () => {
    form.patchValue({ peso: 1.005 });
    enviar();

    http.expectNone(URL);
    const resumen = el.querySelector('[data-testid="resumen-errores"]');
    expect(resumen?.getAttribute('role')).toBe('alert');
    expect(el.textContent).toContain('Escriba la cédula del productor.');
    expect(el.textContent).toContain(
      'El peso bruto admite máximo 2 decimales.',
    );
    expect(campo('peso').getAttribute('aria-invalid')).toBe('true');
    expect(campo('peso').getAttribute('aria-describedby')).toBe(
      'ayuda-peso error-peso',
    );
    expect(el.querySelector('#error-peso')?.textContent).toContain(
      '2 decimales',
    );
  });

  it('envía números y la hora con zona horaria', fakeAsync(() => {
    llenarValido();
    enviar();
    const req = http.expectOne(URL);
    expect(req.request.body).toEqual({
      cedula_productor: '91234518',
      peso_bruto_kg: 120,
      humedad_pct: 9.5,
      fecha_hora_pesaje: jasmine.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00[+-]\d{2}:\d{2}$/,
      ),
    });
    req.flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();
  }));

  it('al registrar emite la recepción y limpia los datos del productor', fakeAsync(() => {
    let emitida: Recepcion | undefined;
    fixture.componentInstance.registrada.subscribe((r) => (emitida = r));
    llenarValido();
    enviar();
    http
      .expectOne(URL)
      .flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();
    fixture.detectChanges();

    expect(emitida).toEqual(RECEPCION);
    expect(form.getRawValue()).toEqual(
      jasmine.objectContaining({ cedula: '', peso: null, humedad: null }),
    );
  }));

  it('muestra en el campo el error que devuelve el servidor', fakeAsync(() => {
    llenarValido();
    enviar();
    http
      .expectOne(URL)
      .flush(
        {
          errores: [
            {
              campo: 'cedula_productor',
              mensaje: 'No existe un productor con esa cédula.',
            },
          ],
        },
        { status: 404, statusText: 'Not Found' },
      );
    flush();
    fixture.detectChanges();

    expect(el.querySelector('#error-cedula')?.textContent).toContain(
      'No existe un productor con esa cédula.',
    );
    expect(campo('cedula').getAttribute('aria-invalid')).toBe('true');
    // El operario no pierde lo digitado.
    expect(form.controls.peso.value).toBe(120);
  }));

  it('si la conexión falla, conserva lo digitado, bloquea la edición y permite reintentar sin duplicar', fakeAsync(() => {
    llenarValido();
    enviar();
    const primera = http.expectOne(URL);
    const clave = primera.request.headers.get('Idempotency-Key');
    primera.flush(null, { status: 0, statusText: 'Unknown Error' });
    tick(ESPERA_BASE_MS);
    http.expectOne(URL).flush(null, { status: 0, statusText: 'Unknown Error' });
    tick(ESPERA_BASE_MS * 2);
    http.expectOne(URL).flush(null, { status: 0, statusText: 'Unknown Error' });
    flush();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="sin-confirmar"]')).not.toBeNull();
    expect(form.controls.cedula.value).toBe('91234518');
    expect(form.disabled).toBeTrue();

    const boton = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Reintentar envío'),
    )!;
    boton.click();
    const reintento = http.expectOne(URL);
    expect(reintento.request.headers.get('Idempotency-Key')).toBe(clave);
    reintento.flush(RECEPCION, { status: 201, statusText: 'Created' });
    flush();
    fixture.detectChanges();

    expect(el.querySelector('[data-testid="sin-confirmar"]')).toBeNull();
    expect(form.enabled).toBeTrue();
  }));

  it('no autocompleta ni guarda lo digitado en el navegador', () => {
    expect(el.querySelector('form')?.getAttribute('autocomplete')).toBe('off');
    expect(campo('cedula').getAttribute('autocomplete')).toBe('off');
  });
});
