import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { RadioButtonModule } from 'primeng/radiobutton';
import { OPERARIOS_SIMULADOS, OperarioSimulado, SesionService } from './sesion.service';

/** Inicio de sesión SIMULADO: el operario elige su usuario de prueba. */
@Component({
  selector: 'app-inicio-sesion',
  imports: [FormsModule, ButtonModule, RadioButtonModule],
  template: `
    <main class="flex min-h-screen items-center justify-center bg-primary-900 p-6">
      <div class="w-full max-w-md rounded-2xl bg-surface-0 p-8 shadow-xl">
        <div class="mb-6 flex items-center gap-3">
          <span class="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-100 text-primary-800" aria-hidden="true">
            <i class="pi pi-box text-2xl"></i>
          </span>
          <div>
            <h1 class="text-2xl font-semibold text-surface-900">Recepción de cacao</h1>
            <p class="text-surface-600">Cacaos del Carare S. A. S.</p>
          </div>
        </div>

        <form (ngSubmit)="iniciar()" class="flex flex-col gap-5">
          <fieldset class="flex flex-col gap-3">
            <legend class="mb-2 font-medium text-surface-800">Seleccione su usuario</legend>
            @for (op of operarios; track op.token) {
              <label
                [for]="op.token"
                class="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-surface-300 px-4 py-3 transition-colors hover:bg-surface-50 has-[:checked]:border-primary-500 has-[:checked]:bg-primary-50"
              >
                <p-radiobutton [inputId]="op.token" name="operario" [value]="op" [(ngModel)]="seleccion" />
                <span>
                  <span class="block font-medium text-surface-900">{{ op.nombre }}</span>
                  <span class="block text-sm text-surface-600">Centro {{ op.centro }} · {{ op.centroNombre }}</span>
                </span>
              </label>
            }
          </fieldset>

          <p-button type="submit" label="Iniciar turno" icon="pi pi-sign-in" size="large" [fluid]="true" [disabled]="!seleccion()" styleClass="min-h-12" />

          <p class="text-center text-sm text-surface-600">
            Sesión simulada para la prueba. En producción se usa la identidad corporativa.
          </p>
        </form>
      </div>
    </main>
  `,
})
export class InicioSesionComponent {
  private readonly sesion = inject(SesionService);
  protected readonly operarios = OPERARIOS_SIMULADOS;
  protected readonly seleccion = signal<OperarioSimulado | null>(null);

  protected iniciar(): void {
    const op = this.seleccion();
    if (op) this.sesion.iniciar(op);
  }
}
