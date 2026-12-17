import { CurrencyPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { SesionService } from '../core/sesion.service';
import { FormularioRecepcionComponent } from './formulario-recepcion.component';
import { LiquidacionComponent } from './liquidacion.component';
import { ListadoRecepcionesComponent } from './listado-recepciones.component';
import { Recepcion } from './recepcion.modelo';

/** Pantalla del operario en la tablet: formulario y liquidación arriba, recepciones del día debajo. */
@Component({
  selector: 'app-pantalla-recepcion',
  imports: [FormularioRecepcionComponent, LiquidacionComponent, ListadoRecepcionesComponent, ButtonModule],
  providers: [CurrencyPipe],
  template: `
    <a
      href="#contenido"
      class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface-0 focus:px-4 focus:py-2 focus:shadow-lg"
    >
      Saltar al formulario
    </a>

    <header class="sticky top-0 z-10 bg-primary-900 text-white shadow-md">
      <div class="mx-auto flex h-16 max-w-screen-xl items-center justify-between gap-4 px-6">
        <div class="flex items-center gap-3">
          <span class="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15" aria-hidden="true">
            <i class="pi pi-box text-xl"></i>
          </span>
          <div class="leading-tight">
            <p class="text-lg font-semibold">Recepción de cacao</p>
            <p class="text-sm text-primary-100">Cacaos del Carare S. A. S.</p>
          </div>
        </div>
        @if (sesion.operario(); as op) {
          <div class="flex items-center gap-4">
            <div class="text-right leading-tight">
              <p class="font-medium">{{ op.nombre }}</p>
              <p class="text-sm text-primary-100">Centro {{ op.centro }} · {{ op.centroNombre }}</p>
            </div>
            <p-button
              label="Cerrar sesión"
              icon="pi pi-sign-out"
              severity="contrast"
              [outlined]="true"
              (onClick)="sesion.cerrar()"
              styleClass="min-h-11 text-white! border-white/60! hover:bg-white/10!"
            />
          </div>
        }
      </div>
    </header>

    <main id="contenido" tabindex="-1" class="mx-auto flex max-w-screen-xl flex-col gap-6 px-6 py-6 outline-none">
      <h1 class="sr-only">Registro de entregas de cacao</h1>

      <p class="sr-only" aria-live="polite" data-testid="anuncio">{{ anuncio() }}</p>

      <div class="grid grid-cols-12 gap-6">
        <div class="col-span-7 rounded-2xl bg-surface-0 p-6 shadow-sm ring-1 ring-surface-200">
          <app-formulario-recepcion (registrada)="alRegistrar($event)" />
        </div>
        <div class="col-span-5 rounded-2xl bg-surface-0 p-6 shadow-sm ring-1 ring-surface-200">
          <app-liquidacion [recepcion]="ultima()" />
        </div>
      </div>

      <div class="rounded-2xl bg-surface-0 p-6 shadow-sm ring-1 ring-surface-200">
        <app-listado-recepciones [version]="version()" />
      </div>
    </main>
  `,
})
export class PantallaRecepcionComponent {
  protected readonly sesion = inject(SesionService);
  private readonly moneda = inject(CurrencyPipe);

  protected readonly ultima = signal<Recepcion | null>(null);
  protected readonly version = signal(0);
  protected readonly anuncio = signal('');

  protected alRegistrar(recepcion: Recepcion): void {
    this.ultima.set(recepcion);
    this.version.update((v) => v + 1);
    const valor = this.moneda.transform(recepcion.valor_a_pagar_cop, 'COP', 'symbol-narrow', '1.0-0');
    this.anuncio.set(
      recepcion.estado === 'ACEPTADA'
        ? `Entrega registrada para ${recepcion.productor.nombre}. Valor a pagar: ${valor}.`
        : `Entrega rechazada para ${recepcion.productor.nombre} por humedad mayor a 12 %. Valor a pagar: ${valor}.`,
    );
  }
}
