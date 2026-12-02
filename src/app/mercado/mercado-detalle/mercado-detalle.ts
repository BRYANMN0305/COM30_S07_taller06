import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of, switchMap, tap } from 'rxjs';
import { ErrorMercado, MercadoService } from '../mercado.service';
import { Producto } from '../producto';

@Component({
  selector: 'app-mercado-detalle',
  imports: [CurrencyPipe, RouterLink],
  templateUrl: './mercado-detalle.html',
  styleUrl: './mercado-detalle.css',
})
export class MercadoDetalle {
  private readonly mercado = inject(MercadoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly intento = signal(0);

  readonly id = input.required<string>();

  protected readonly producto = signal<Producto | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal<ErrorMercado | null>(null);

  private readonly numero = computed(() => Number(this.id()));
  private readonly peticion = computed(() => ({
    id: this.numero(),
    intento: this.intento(),
  }));

  constructor() {
    toObservable(this.peticion)
      .pipe(
        tap(() => {
          this.cargando.set(true);
          this.error.set(null);
          this.producto.set(null);
        }),
        switchMap(({ id }) => {
          if (!Number.isInteger(id) || id <= 0) {
            this.error.set(
              new ErrorMercado(400, 'El id debe ser un número entero positivo.'),
            );
            this.cargando.set(false);
            return of(null);
          }

          return this.mercado.porId(id).pipe(
            catchError((error: ErrorMercado) => {
              this.error.set(error);
              return of(null);
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((producto) => {
        this.cargando.set(false);

        if (producto) {
          this.producto.set(producto);
        }
      });
  }

  protected reintentar(): void {
    this.intento.update((valor) => valor + 1);
  }
}
