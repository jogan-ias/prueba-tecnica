import {
  Component,
  ElementRef,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { KeyFilterModule } from 'primeng/keyfilter';
import { MessageModule } from 'primeng/message';
import { AriaCampoDirective } from './aria-campo.directive';
import { DatepickerAccesibleDirective } from './datepicker-accesible.directive';
import {
  EnvioRecepcionService,
  ResultadoEnvio,
} from './envio-recepcion.service';
import { ErrorCampo, NuevaRecepcion, Recepcion } from './recepcion.modelo';
import {
  aIsoConZona,
  ahoraAlMinuto,
  errorCedula,
  errorFechaPesaje,
  errorHumedad,
  errorPeso,
  validador,
  VENTANA_PESAJE_MS,
} from './validacion-recepcion';

type Campo = 'cedula' | 'peso' | 'humedad' | 'fechaPesaje';

/** Formulario tipado de una entrega. */
export type FormularioEntrega = FormGroup<{
  cedula: FormControl<string>;
  peso: FormControl<number | null>;
  humedad: FormControl<number | null>;
  fechaPesaje: FormControl<Date | null>;
}>;

/** Campos del contrato de la API → controles del formulario. */
const CAMPO_DE_API: Record<string, Campo> = {
  cedula_productor: 'cedula',
  peso_bruto_kg: 'peso',
  humedad_pct: 'humedad',
  fecha_hora_pesaje: 'fechaPesaje',
};

const ETIQUETAS: Record<Campo, string> = {
  cedula: 'Cédula del productor',
  peso: 'Peso bruto',
  humedad: 'Humedad',
  fechaPesaje: 'Fecha y hora de pesaje',
};

const ORDEN: Campo[] = ['cedula', 'peso', 'humedad', 'fechaPesaje'];

@Component({
  selector: 'app-formulario-recepcion',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    DatePickerModule,
    KeyFilterModule,
    MessageModule,
    AriaCampoDirective,
    DatepickerAccesibleDirective,
  ],
  templateUrl: './formulario-recepcion.component.html',
})
export class FormularioRecepcionComponent {
  protected readonly envio = inject(EnvioRecepcionService);

  /** Se emite cuando el servidor confirma el registro. */
  readonly registrada = output<Recepcion>();

  protected readonly etiquetas = ETIQUETAS;
  /** El selector solo ofrece las últimas 24 h, igual que la regla del servidor. */
  protected readonly maxPesaje = signal(new Date());
  protected readonly minPesaje = signal(new Date(Date.now() - VENTANA_PESAJE_MS));

  protected readonly form: FormularioEntrega = new FormGroup({
    cedula: new FormControl('', {
      nonNullable: true,
      validators: validador(errorCedula),
    }),
    peso: new FormControl<number | null>(null, {
      validators: validador(errorPeso),
    }),
    humedad: new FormControl<number | null>(null, {
      validators: validador(errorHumedad),
    }),
    fechaPesaje: new FormControl<Date | null>(ahoraAlMinuto(), {
      validators: validador<Date | null>((v) =>
        errorFechaPesaje(v, new Date()),
      ),
    }),
  });

  /** Se marca al intentar enviar: desde ahí se muestran todos los errores. */
  private readonly intentoEnviar = signal(false);
  /** Errores sin campo (p. ej. sesión vencida). */
  protected readonly errorGeneral = signal<string | null>(null);
  /** Fuerza recalcular el resumen tras cambios del formulario. */
  private readonly version = signal(0);

  protected readonly resumen = computed(() => {
    this.version();
    if (!this.intentoEnviar()) return [];
    return ORDEN.filter((c) => this.mensaje(c)).map((c) => ({
      campo: c,
      mensaje: this.mensaje(c) as string,
    }));
  });

  private readonly resumenRef =
    viewChild<ElementRef<HTMLElement>>('resumenErrores');

  constructor() {
    this.form.valueChanges.subscribe(() => {
      this.version.update((v) => v + 1);
      this.errorGeneral.set(null);
    });
  }

  protected mensaje(campo: Campo): string | null {
    const control = this.form.controls[campo];
    if (!control.errors || (!control.touched && !this.intentoEnviar()))
      return null;
    return (control.errors['servidor'] ?? control.errors['regla'] ?? null) as
      | string
      | null;
  }

  protected describedBy(campo: Campo): string {
    return this.mensaje(campo)
      ? `ayuda-${campo} error-${campo}`
      : `ayuda-${campo}`;
  }

  protected async registrar(): Promise<void> {
    if (this.envio.enviando()) return;
    this.intentoEnviar.set(true);
    // Recalcula la regla de "no futura / 24 h" con la hora actual.
    this.form.controls.fechaPesaje.updateValueAndValidity();
    this.form.markAllAsTouched();
    // El tema de PrimeNG pinta el error con .ng-invalid.ng-dirty.
    Object.values(this.form.controls).forEach((c) => c.markAsDirty());
    this.version.update((v) => v + 1);

    if (this.form.invalid) {
      this.enfocarResumen();
      return;
    }
    const v = this.form.getRawValue();
    const cuerpo: NuevaRecepcion = {
      cedula_productor: v.cedula,
      peso_bruto_kg: v.peso as number,
      humedad_pct: v.humedad as number,
      fecha_hora_pesaje: aIsoConZona(v.fechaPesaje as Date),
    };
    this.form.disable({ emitEvent: false });
    this.procesar(await this.envio.enviar(cuerpo));
  }

  protected async reintentar(): Promise<void> {
    if (this.envio.enviando()) return;
    this.procesar(await this.envio.reintentar());
  }

  protected limpiar(): void {
    this.form.reset({
      cedula: '',
      peso: null,
      humedad: null,
      fechaPesaje: ahoraAlMinuto(),
    });
    this.intentoEnviar.set(false);
    this.errorGeneral.set(null);
    this.maxPesaje.set(new Date());
    this.minPesaje.set(new Date(Date.now() - VENTANA_PESAJE_MS));
    document.getElementById('cedula')?.focus();
  }

  protected enfocar(evento: Event, campo: Campo): void {
    evento.preventDefault();
    document.getElementById(campo)?.focus();
  }

  private procesar(resultado: ResultadoEnvio): void {
    switch (resultado.tipo) {
      case 'registrada':
        this.form.enable({ emitEvent: false });
        this.registrada.emit(resultado.recepcion);
        this.limpiar();
        break;
      case 'rechazada':
        this.form.enable({ emitEvent: false });
        this.aplicarErroresServidor(resultado.errores);
        break;
      case 'sin-confirmar':
        // El formulario queda bloqueado: solo se puede reintentar la misma entrega.
        break;
    }
  }

  private aplicarErroresServidor(errores: ErrorCampo[]): void {
    const generales: string[] = [];
    for (const error of errores) {
      const campo = CAMPO_DE_API[error.campo];
      if (campo) {
        this.form.controls[campo].setErrors({ servidor: error.mensaje });
        this.form.controls[campo].markAsTouched();
        this.form.controls[campo].markAsDirty();
      } else {
        generales.push(error.mensaje);
      }
    }
    this.errorGeneral.set(generales.length > 0 ? generales.join(' ') : null);
    this.version.update((v) => v + 1);
    this.enfocarResumen();
  }

  private enfocarResumen(): void {
    setTimeout(() => this.resumenRef()?.nativeElement.focus());
  }
}
