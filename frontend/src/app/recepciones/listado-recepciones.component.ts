import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import {
  Component,
  DestroyRef,
  NgZone,
  OnInit,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { Recepcion } from './recepcion.modelo';
import { RecepcionesApi } from './recepciones.api';

/** Filas por página: ~4 KB por página en el enlace satelital (límite del contrato: 50). */
export const FILAS_POR_PAGINA = 10;
/**
 * Actualización automática de la página visible. La v1 descargaba el día
 * completo cada 20 s en cada tablet; aquí es una sola página cada 60 s y solo
 * con la pestaña visible.
 */
export const ACTUALIZACION_MS = 60_000;

@Component({
  selector: 'app-listado-recepciones',
  imports: [
    TableModule,
    TagModule,
    ButtonModule,
    MessageModule,
    CurrencyPipe,
    DecimalPipe,
    DatePipe,
  ],
  templateUrl: './listado-recepciones.component.html',
})
export class ListadoRecepcionesComponent implements OnInit {
  private readonly api = inject(RecepcionesApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zona = inject(NgZone);

  /** Cambia cuando se registra una entrega: vuelve a la primera página. */
  readonly version = input(0);

  protected readonly filas = FILAS_POR_PAGINA;
  protected readonly items = signal<Recepcion[]>([]);
  protected readonly total = signal(0);
  protected readonly cargando = signal(false);
  protected readonly error = signal(false);
  protected readonly primera = signal(0);
  protected readonly actualizado = signal<Date | null>(null);
  protected readonly anuncio = signal('');

  constructor() {
    effect(() => {
      if (this.version() > 0) untracked(() => this.cargar(0));
    });
  }

  ngOnInit(): void {
    this.cargar(0);
    // Fuera de la zona de Angular: el temporizador no dispara detección de cambios
    // ni impide que la app quede "estable"; solo entra a la zona para recargar.
    const temporizador = this.zona.runOutsideAngular(() =>
      setInterval(() => {
        if (document.visibilityState === 'visible' && !this.cargando()) {
          this.zona.run(() => this.cargar(this.primera(), true));
        }
      }, ACTUALIZACION_MS),
    );
    this.destroyRef.onDestroy(() => clearInterval(temporizador));
  }

  protected alCambiarPagina(evento: TableLazyLoadEvent): void {
    this.cargar(evento.first ?? 0);
  }

  protected actualizar(): void {
    this.cargar(this.primera());
  }

  private cargar(primera: number, silencioso = false): void {
    const pagina = Math.floor(primera / FILAS_POR_PAGINA) + 1;
    this.cargando.set(true);
    this.api.listar(pagina, FILAS_POR_PAGINA).subscribe({
      next: (respuesta) => {
        this.items.set(respuesta.items);
        this.total.set(respuesta.total);
        this.primera.set(primera);
        this.error.set(false);
        this.cargando.set(false);
        this.actualizado.set(new Date());
        if (!silencioso) {
          this.anuncio.set(
            `Página ${pagina}: ${respuesta.items.length} de ${respuesta.total} recepciones de hoy.`,
          );
        }
      },
      error: () => {
        this.error.set(true);
        this.cargando.set(false);
      },
    });
  }
}
