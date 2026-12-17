import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { TagModule } from 'primeng/tag';
import { Recepcion } from './recepcion.modelo';

/** Liquidación de la última entrega registrada, para comunicarla al productor. */
@Component({
  selector: 'app-liquidacion',
  imports: [TagModule, CurrencyPipe, DecimalPipe, DatePipe],
  template: `
    <section aria-labelledby="titulo-liquidacion" class="flex h-full flex-col gap-4">
      <h2 id="titulo-liquidacion" class="text-xl font-semibold text-surface-900">Liquidación</h2>

      @if (recepcion(); as r) {
        <div data-testid="liquidacion" class="flex flex-1 flex-col gap-4">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="text-lg font-semibold text-surface-900">{{ r.productor.nombre }}</p>
              <p class="text-sm text-surface-600">
                {{ r.productor.codigo }} · C.C. {{ r.productor.cedula_enmascarada }}
              </p>
            </div>
            <p-tag
              [value]="r.estado === 'ACEPTADA' ? 'Aceptada' : 'Rechazada'"
              [severity]="r.estado === 'ACEPTADA' ? 'success' : 'danger'"
              [icon]="r.estado === 'ACEPTADA' ? 'pi pi-check-circle' : 'pi pi-times-circle'"
              styleClass="text-base px-3 py-1"
            />
          </div>

          <div
            class="rounded-xl px-5 py-4"
            [class]="r.estado === 'ACEPTADA' ? 'bg-primary-50 border border-primary-200' : 'bg-red-50 border border-red-200'"
          >
            <p class="text-sm font-medium text-surface-700">Valor a pagar</p>
            <p class="text-4xl font-bold tracking-tight text-surface-950" data-testid="valor-a-pagar">
              {{ r.valor_a_pagar_cop | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}
            </p>
            @if (r.estado === 'RECHAZADA') {
              <p class="mt-2 font-medium text-red-800">
                Humedad de {{ r.humedad_pct | number: '1.1-1' }} % supera el máximo de 12 %. El productor debe
                secar el grano y volver a entregarlo.
              </p>
            }
          </div>

          <dl class="grid grid-cols-2 gap-x-4 gap-y-3 text-base">
            <div>
              <dt class="text-sm text-surface-600">Peso bruto</dt>
              <dd class="font-semibold">{{ r.peso_bruto_kg | number: '1.2-2' }} kg</dd>
            </div>
            <div>
              <dt class="text-sm text-surface-600">Humedad</dt>
              <dd class="font-semibold">{{ r.humedad_pct | number: '1.1-1' }} %</dd>
            </div>
            <div>
              <dt class="text-sm text-surface-600">Peso liquidable</dt>
              <dd class="font-semibold">{{ r.peso_liquidable_kg | number: '1.2-2' }} kg</dd>
            </div>
            <div>
              <dt class="text-sm text-surface-600">Precio de referencia</dt>
              <dd class="font-semibold">{{ r.precio_referencia_cop_kg | currency: 'COP' : 'symbol-narrow' : '1.0-0' }}/kg</dd>
            </div>
            <div class="col-span-2">
              <dt class="text-sm text-surface-600">Pesaje</dt>
              <dd class="font-semibold">{{ r.fecha_hora_pesaje | date: "d 'de' MMMM, HH:mm" : '-0500' }}</dd>
            </div>
          </dl>
        </div>
      } @else {
        <div
          class="flex flex-1 flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-surface-300 p-6 text-center"
        >
          <i class="pi pi-calculator text-4xl text-surface-500" aria-hidden="true"></i>
          <p class="text-surface-700">Registre una entrega para ver aquí su liquidación.</p>
        </div>
      }
    </section>
  `,
})
export class LiquidacionComponent {
  readonly recepcion = input<Recepcion | null>(null);
}
