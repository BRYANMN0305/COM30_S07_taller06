import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import { catchError, Observable, tap, throwError } from 'rxjs';
import {
  CambioProducto,
  ListadoProductos,
  NuevoProducto,
  OrdenPrecio,
  Producto,
} from './producto';

export const MERCADO_API = 'https://dummyjson.com';
const CATEGORIA = 'groceries';

export class ErrorMercado extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ErrorMercado';
  }
}

@Injectable({ providedIn: 'root' })
export class MercadoService {
  private readonly http = inject(HttpClient);
  private readonly consulta = signal('');
  private readonly orden = signal<OrdenPrecio>('todos');

  readonly listado = httpResource<ListadoProductos>(() => {
    const texto = this.consulta().trim();
    const orden = this.orden();
    const params: Record<string, string | number> = { limit: 0 };

    if (texto) {
      params['q'] = texto;
    } else {
      params['select'] = 'title,price,stock';
    }

    if (orden !== 'todos') {
      params['sortBy'] = 'price';
      params['order'] = orden === 'precio-desc' ? 'desc' : 'asc';
      params['limit'] = 3;
    }

    return {
      url: texto
        ? `${MERCADO_API}/products/search`
        : `${MERCADO_API}/products/category/${CATEGORIA}`,
      params,
    };
  });

  readonly productos = computed(() => this.listado.value()?.products ?? []);
  readonly total = computed(() => this.listado.value()?.total ?? 0);
  readonly reponer = computed(
    () => this.productos().filter((producto) => producto.stock < 10).length,
  );
  readonly errorListado = computed(() => {
    const error = this.listado.error();

    return error ? errorMercado(error) : null;
  });

  buscar(texto: string): void {
    this.consulta.set(texto.trim());
  }

  ordenar(orden: OrdenPrecio): void {
    this.orden.set(orden);
  }

  recargar(): void {
    this.listado.reload();
  }

  porId(id: number): Observable<Producto> {
    return this.http.get<Producto>(`${MERCADO_API}/products/${id}`).pipe(
      catchError((error) => throwError(() => errorMercado(error))),
    );
  }

  crear(datos: NuevoProducto): Observable<Producto> {
    return this.http
      .post<Producto>(`${MERCADO_API}/products/add`, {
        ...datos,
        category: CATEGORIA,
      })
      .pipe(
        tap((producto) => this.insertarLocal(producto)),
        catchError((error) => throwError(() => errorMercado(error))),
      );
  }

  cambiar(id: number, cambios: CambioProducto): Observable<Producto> {
    return this.http.patch<Producto>(`${MERCADO_API}/products/${id}`, cambios).pipe(
      tap((producto) => this.reemplazarLocal(producto)),
      catchError((error) => throwError(() => errorMercado(error))),
    );
  }

  eliminar(id: number): Observable<Producto> {
    return this.http.delete<Producto>(`${MERCADO_API}/products/${id}`).pipe(
      tap(() => this.quitarLocal(id)),
      catchError((error) => throwError(() => errorMercado(error))),
    );
  }

  private insertarLocal(producto: Producto): void {
    this.listado.value.update((actual) => {
      if (!actual) {
        return { products: [producto], total: 1, skip: 0, limit: 0 };
      }

      return {
        ...actual,
        products: [producto, ...actual.products],
        total: actual.total + 1,
      };
    });
  }

  private reemplazarLocal(producto: Producto): void {
    this.listado.value.update((actual) => {
      if (!actual) {
        return actual;
      }

      return {
        ...actual,
        products: actual.products.map((item) =>
          item.id === producto.id ? producto : item,
        ),
      };
    });
  }

  private quitarLocal(id: number): void {
    this.listado.value.update((actual) => {
      if (!actual) {
        return actual;
      }

      return {
        ...actual,
        products: actual.products.filter((producto) => producto.id !== id),
        total: Math.max(0, actual.total - 1),
      };
    });
  }
}

export function errorMercado(error: unknown): ErrorMercado {
  if (error instanceof ErrorMercado) {
    return error;
  }

  if (!(error instanceof HttpErrorResponse)) {
    return new ErrorMercado(0, 'Ocurrió un error inesperado. Inténtalo de nuevo.');
  }

  const detalle = mensajeApi(error);

  if (error.status === 0) {
    return new ErrorMercado(
      0,
      'No hay conexión con el mercado. Revisa tu red e inténtalo de nuevo.',
    );
  }

  if (error.status === 404) {
    return new ErrorMercado(
      404,
      `No encontrado (404). ${detalle ?? 'El producto solicitado no existe.'}`,
    );
  }

  if (error.status >= 500) {
    return new ErrorMercado(
      error.status,
      `El servidor falló (${error.status}). Inténtalo más tarde.`,
    );
  }

  return new ErrorMercado(
    error.status,
    detalle ?? `La petición falló (${error.status}).`,
  );
}

function mensajeApi(error: HttpErrorResponse): string | null {
  const cuerpo: unknown = error.error;

  if (typeof cuerpo === 'string' && cuerpo.trim()) {
    return cuerpo.trim();
  }

  if (
    typeof cuerpo === 'object' &&
    cuerpo !== null &&
    'message' in cuerpo &&
    typeof cuerpo.message === 'string'
  ) {
    return cuerpo.message;
  }

  return null;
}
