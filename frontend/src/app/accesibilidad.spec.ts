import { registerLocaleData } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import localeEsCo from '@angular/common/locales/es-CO';
import { LOCALE_ID, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import axe from 'axe-core';
import { providePrimeNG } from 'primeng/config';
import { InicioSesionComponent } from './core/inicio-sesion.component';
import { OPERARIOS_SIMULADOS, SesionService } from './core/sesion.service';
import { PantallaRecepcionComponent } from './recepciones/pantalla-recepcion.component';
import { Recepcion } from './recepciones/recepcion.modelo';
import { CONFIG_PRIMENG } from './tema';

registerLocaleData(localeEsCo);

/** WCAG 2.0, 2.1 y 2.2, niveles A y AA. */
const REGLAS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const RECEPCIONES: Recepcion[] = [
  {
    id: 'a',
    productor: { codigo: 'PR-0102', nombre: 'Ernesto Gómez Ardila', cedula_enmascarada: 'XXXX4518' },
    peso_bruto_kg: 120,
    humedad_pct: 9.5,
    peso_liquidable_kg: 116.77,
    precio_referencia_cop_kg: 15020,
    valor_a_pagar_cop: 1_753_885,
    estado: 'ACEPTADA',
    fecha_hora_pesaje: '2026-11-19T09:40:00-05:00',
    fecha_hora_registro: '2026-11-19T10:00:00-05:00',
  },
  {
    id: 'b',
    productor: { codigo: 'PR-0103', nombre: 'Rosa Elvira Vargas Díaz', cedula_enmascarada: 'XXXX0937' },
    peso_bruto_kg: 45,
    humedad_pct: 13.1,
    peso_liquidable_kg: 0,
    precio_referencia_cop_kg: 15020,
    valor_a_pagar_cop: 0,
    estado: 'RECHAZADA',
    fecha_hora_pesaje: '2026-11-19T09:55:00-05:00',
    fecha_hora_registro: '2026-11-19T10:00:00-05:00',
  },
];

async function auditar(fixture: ComponentFixture<unknown>): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const resultado = await axe.run(fixture.nativeElement as HTMLElement, { runOnly: REGLAS });
  const detalle = resultado.violations
    .map((v) => `${v.id} (${v.impact}): ${v.help}\n  ${v.nodes.map((n) => n.target.join(' ')).join('\n  ')}`)
    .join('\n');
  expect(resultado.violations.length).withContext(detalle).toBe(0);
}

describe('Accesibilidad WCAG 2.2 AA (axe-core)', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        { provide: LOCALE_ID, useValue: 'es-CO' },
        providePrimeNG(CONFIG_PRIMENG),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  function crear<T>(componente: Type<T>): ComponentFixture<T> {
    const fixture = TestBed.createComponent(componente);
    document.body.appendChild(fixture.nativeElement);
    return fixture;
  }

  it('inicio de sesión', async () => {
    await auditar(crear(InicioSesionComponent));
  });

  describe('pantalla de recepción', () => {
    let fixture: ComponentFixture<PantallaRecepcionComponent>;

    beforeEach(() => {
      TestBed.inject(SesionService).iniciar(OPERARIOS_SIMULADOS[0]);
      fixture = crear(PantallaRecepcionComponent);
      fixture.detectChanges();
      http.expectOne((r) => r.url === '/api/v1/recepciones').flush({ items: RECEPCIONES, pagina: 1, tamano: 10, total: 2 });
    });

    afterEach(() => fixture.destroy());

    it('con el listado del día', async () => {
      await auditar(fixture);
    });

    it('con errores de validación en el formulario', async () => {
      fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit'));
      await auditar(fixture);
      expect(fixture.nativeElement.querySelectorAll('[aria-invalid="true"]').length).toBe(3);
    });

    it('con la liquidación de una entrega aceptada y una rechazada', async () => {
      const pantalla = fixture.componentInstance as unknown as { alRegistrar(r: Recepcion): void };
      pantalla.alRegistrar(RECEPCIONES[0]);
      fixture.detectChanges();
      http.expectOne((r) => r.url === '/api/v1/recepciones').flush({ items: RECEPCIONES, pagina: 1, tamano: 10, total: 2 });
      await auditar(fixture);

      pantalla.alRegistrar(RECEPCIONES[1]);
      fixture.detectChanges();
      http.expectOne((r) => r.url === '/api/v1/recepciones').flush({ items: RECEPCIONES, pagina: 1, tamano: 10, total: 2 });
      await auditar(fixture);
    });
  });
});
