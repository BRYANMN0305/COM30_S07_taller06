import { CurrencyPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize, map, tap } from 'rxjs';
import { ErrorMercado, MercadoService } from '../mercado.service';
import { OrdenPrecio, Producto } from '../producto';

@Component({
  selector: 'app-mercado-lista',
  imports: [CurrencyPipe, ReactiveFormsModule, RouterLink],
  templateUrl: './mercado-lista.html',
  styleUrl: './mercado-lista.css',
})
export class MercadoLista {
  private readonly mercado = inject(MercadoService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly listado = this.mercado.listado;
  protected readonly productos = this.mercado.productos;
  protected readonly total = this.mercado.total;
  protected readonly reponer = this.mercado.reponer;
  protected readonly errorListado = this.mercado.errorListado;

  protected readonly busqueda = new FormControl('', { nonNullable: true });
  protected readonly texto = signal('');
  protected readonly ordenActual = signal<OrdenPrecio>('todos');
  protected readonly guardando = signal(false);
  protected readonly actualizando = signal<number | null>(null);
  protected readonly eliminando = signal<number | null>(null);
  protected readonly mensaje = signal<string | null>(null);
  protected readonly errorAccion = signal<string | null>(null);

  protected readonly alta = new FormGroup({
    title: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(2)],
    }),
    price: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0.01)],
    }),
    stock: new FormControl(0, {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.min(0),
        Validators.pattern(/^\d+$/),
      ],
    }),
  });

  protected readonly hayBusqueda = computed(() => this.texto().length > 0);

  constructor() {
    this.busqueda.valueChanges
      .pipe(
        map((texto) => texto.trim()),
        tap((texto) => this.texto.set(texto)),
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((texto) => this.mercado.buscar(texto));
  }

  protected cambiarOrden(valor: string): void {
    const orden = valor as OrdenPrecio;

    this.ordenActual.set(orden);
    this.mercado.ordenar(orden);
  }

  protected limpiarBusqueda(): void {
    this.busqueda.setValue('');
    this.texto.set('');
    this.mercado.buscar('');
  }

  protected reintentar(): void {
    this.errorAccion.set(null);
    this.mensaje.set(null);
    this.mercado.recargar();
  }

  protected guardar(): void {
    this.errorAccion.set(null);
    this.mensaje.set(null);

    if (this.alta.invalid) {
      this.alta.markAllAsTouched();
      return;
    }

    const { title, price, stock } = this.alta.getRawValue();

    this.guardando.set(true);

    this.mercado
      .crear({ title: title.trim(), price, stock })
      .pipe(
        finalize(() => this.guardando.set(false)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (producto) => {
          this.mensaje.set(
            `Alta correcta: ${producto.title} con id ${producto.id}. El listado ahora tiene ${this.productos().length} productos.`,
          );
          this.alta.reset({ title: '', price: 0, stock: 0 });
        },
        error: (error: ErrorMercado) => this.errorAccion.set(error.message),
      });
  }

  protected cambiarStock(producto: Producto, stock: number): void {
    this.errorAccion.set(null);
    this.mensaje.set(null);

    if (!Number.isInteger(stock) || stock < 0) {
      this.errorAccion.set('El stock debe ser un número entero mayor o igual a 0.');
      return;
    }

    this.actualizando.set(producto.id);

    this.mercado
      .cambiar(producto.id, { stock })
      .pipe(
        finalize(() => this.actualizando.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (actualizado) => {
          this.mensaje.set(
            `Stock actualizado: ${actualizado.title} ahora tiene ${actualizado.stock}. Quedan ${this.mercado.reponer()} productos por reponer.`,
          );
        },
        error: (error: ErrorMercado) => this.errorAccion.set(error.message),
      });
  }

  protected eliminar(producto: Producto): void {
    this.errorAccion.set(null);
    this.mensaje.set(null);
    this.eliminando.set(producto.id);

    this.mercado
      .eliminar(producto.id)
      .pipe(
        finalize(() => this.eliminando.set(null)),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: () => {
          this.mensaje.set(
            `Producto eliminado: ${producto.title} (id ${producto.id}). Quedan ${this.productos().length} productos en el listado.`,
          );
        },
        error: (error: ErrorMercado) => this.errorAccion.set(error.message),
      });
  }
}
