import { DestroyRef, Directive, inject } from '@angular/core';
import { DatePicker } from 'primeng/datepicker';

/**
 * Corrige dos fallas de accesibilidad de p-datepicker (PrimeNG 19) mientras el
 * calendario está abierto. Las detecta axe-core:
 *
 * - Botones de subir/bajar hora y minuto: PrimeNG pone el aria-label en el
 *   elemento <p-button> y no en el <button> interno, que queda sin nombre
 *   (WCAG 4.1.2). Se copia al botón.
 * - Botones de mes y año: su nombre accesible ("Elegir mes") no contiene el
 *   texto visible ("diciembre"), y quien usa control por voz no puede
 *   nombrarlos (WCAG 2.5.3). Se antepone el texto visible.
 */
@Directive({ selector: 'p-datepicker[appDatepickerAccesible]' })
export class DatepickerAccesibleDirective {
  private readonly datepicker = inject(DatePicker);
  private observador: MutationObserver | null = null;

  constructor() {
    const abierto = this.datepicker.onShow.subscribe(() => this.observar());
    const cerrado = this.datepicker.onClose.subscribe(() => this.dejarDeObservar());
    inject(DestroyRef).onDestroy(() => {
      abierto.unsubscribe();
      cerrado.unsubscribe();
      this.dejarDeObservar();
    });
  }

  private observar(): void {
    const panel = this.panel();
    if (!panel) return;
    this.corregir(panel);
    this.observador?.disconnect();
    // El panel se re-renderiza al cambiar de mes o de hora: corrige cada vez.
    this.observador = new MutationObserver(() => this.corregir(panel));
    this.observador.observe(panel, { childList: true, subtree: true, characterData: true });
  }

  private dejarDeObservar(): void {
    this.observador?.disconnect();
    this.observador = null;
  }

  private panel(): HTMLElement | null {
    const overlay = (this.datepicker as unknown as { overlay?: HTMLElement }).overlay;
    return overlay ?? document.querySelector<HTMLElement>('.p-datepicker-panel');
  }

  private corregir(panel: HTMLElement): void {
    for (const host of Array.from(panel.querySelectorAll<HTMLElement>('p-button[aria-label]'))) {
      const boton = host.querySelector('button');
      const nombre = host.getAttribute('aria-label');
      if (boton && nombre && boton.getAttribute('aria-label') !== nombre) boton.setAttribute('aria-label', nombre);
    }
    for (const [selector, accion] of [
      ['.p-datepicker-select-month', 'elegir mes'],
      ['.p-datepicker-select-year', 'elegir año'],
    ] as const) {
      const boton = panel.querySelector<HTMLElement>(selector);
      const visible = boton?.textContent?.trim();
      const nombre = `${visible}, ${accion}`;
      if (boton && visible && boton.getAttribute('aria-label') !== nombre) boton.setAttribute('aria-label', nombre);
    }
  }
}
