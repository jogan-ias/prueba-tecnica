import { Directive, ElementRef, afterRenderEffect, inject, input } from '@angular/core';

/**
 * Pone `aria-invalid` y `aria-describedby` en el `<input>` real de un campo.
 * Los componentes de PrimeNG (p-inputnumber, p-datepicker) renderizan el input
 * por dentro y no exponen esos atributos, que los lectores de pantalla
 * necesitan para anunciar el error y la ayuda del campo (WCAG 3.3.1 y 1.3.1).
 */
@Directive({ selector: '[appAriaCampo]' })
export class AriaCampoDirective {
  /** Ids de los textos que describen el campo (ayuda y error). */
  readonly appAriaCampo = input.required<string>();
  readonly appAriaInvalido = input(false);

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  constructor() {
    afterRenderEffect(() => {
      const describedBy = this.appAriaCampo();
      const invalido = this.appAriaInvalido();
      const el = this.host.nativeElement;
      const campo = el instanceof HTMLInputElement ? el : el.querySelector('input');
      if (!campo) return;
      campo.setAttribute('aria-describedby', describedBy);
      if (invalido) campo.setAttribute('aria-invalid', 'true');
      else campo.removeAttribute('aria-invalid');
    });
  }
}
