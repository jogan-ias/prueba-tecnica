import { Component, inject } from '@angular/core';
import { InicioSesionComponent } from './core/inicio-sesion.component';
import { SesionService } from './core/sesion.service';
import { PantallaRecepcionComponent } from './recepciones/pantalla-recepcion.component';

@Component({
  selector: 'app-root',
  imports: [InicioSesionComponent, PantallaRecepcionComponent],
  template: `
    @if (sesion.activa()) {
      <!-- Carga diferida: la pantalla (tabla, formulario) va en su propio chunk. -->
      @defer {
        <app-pantalla-recepcion />
      } @loading (minimum 200ms) {
        <p class="p-6 text-surface-700" role="status">Cargando…</p>
      } @error {
        <p class="p-6 text-red-700" role="alert">
          No se pudo cargar la pantalla. Recargue la página.
        </p>
      }
    } @else {
      <app-inicio-sesion />
    }
  `,
})
export class AppComponent {
  protected readonly sesion = inject(SesionService);
}
