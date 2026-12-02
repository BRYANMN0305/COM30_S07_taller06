export interface Producto {
  id: number;
  title: string;
  price: number;
  stock: number;
}

export interface ListadoProductos {
  products: Producto[];
  total: number;
  skip: number;
  limit: number;
}

export interface NuevoProducto {
  title: string;
  price: number;
  stock: number;
}

export type CambioProducto = Partial<Pick<Producto, 'title' | 'price' | 'stock'>>;

export type OrdenPrecio = 'todos' | 'precio-desc' | 'precio-asc';
