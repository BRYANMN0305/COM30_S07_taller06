# COM30 · Taller 09 · Mercado con HttpClient

Aplicación Angular que amplía el repositorio del **Taller 08** con la sección **`/mercado`**, un CRUD de la categoría `groceries` de la API pública [DummyJSON](https://dummyjson.com). La ruta se carga de forma diferida con `loadChildren` y las escrituras actualizan el estado local con la respuesta del servidor.

Los commits del taller llevan el prefijo `T09:`.

## Rutas

`app.config.ts` usa `provideRouter(routes, withComponentInputBinding())` y `provideHttpClient()`.

| Ruta | Vista | Carga |
| --- | --- | --- |
| `''` | Redirección a `/reservas` | `pathMatch: 'full'` |
| `reservas` | `RegistroLista` | componente |
| `reservas/nueva` | `RegistroForm` | componente |
| `reservas/:id` | `RegistroDetalle` | componente |
| `estadisticas` | `Estadisticas` | `loadComponent` |
| `mercado` | `MercadoLista` | **`loadChildren`** |
| `mercado/:id` | `MercadoDetalle` | ruta hija |
| `parcial2` | `Parcial2` | componente |
| `**` | `NoEncontrado` | comodín, última ruta |

La ruta `/mercado` se declara en `app.routes.ts` con:

```ts
{
  path: 'mercado',
  loadChildren: () =>
    import('./mercado/mercado.routes').then((modulo) => modulo.MERCADO_ROUTES),
}
```

## Sección `/mercado`

### Archivos

```text
src/app/mercado/
├── producto.ts
├── mercado.service.ts
├── mercado.routes.ts
├── mercado-lista/
│   ├── mercado-lista.ts
│   ├── mercado-lista.html
│   └── mercado-lista.css
└── mercado-detalle/
    ├── mercado-detalle.ts
    ├── mercado-detalle.html
    └── mercado-detalle.css
```

### Servicio

`MercadoService` es la única puerta hacia la API:

- Constante `MERCADO_API = 'https://dummyjson.com'`.
- `listado = httpResource<ListadoProductos>(...)` con los parámetros reactivos de búsqueda y orden.
- `productos`, `total`, `reponer` y `errorListado` con `computed`.
- `buscar(texto)`, `ordenar(orden)` y `recargar()`.
- `porId(id)` con `HttpClient.get<Producto>()` tipado.
- `crear(datos)` con `POST /products/add`.
- `cambiar(id, cambios)` con `PATCH /products/:id`.
- `eliminar(id)` con `DELETE /products/:id`.

Los componentes solo inyectan `MercadoService`; ninguno inyecta `HttpClient` directamente.

### Endpoints

| Operación | Petición | Respuesta |
| --- | --- | --- |
| Listado | `GET /products/category/groceries?limit=0&select=title,price,stock` | `200` · 27 productos |
| Búsqueda | `GET /products/search?q=pepper&limit=0` | `200` · `products`, `total` |
| Orden | `GET /products/category/groceries?sortBy=price&order=desc&limit=3` | `200` · 3 productos |
| Detalle | `GET /products/26` | `200` · `404` si no existe |
| Alta | `POST /products/add` · `{ title, price, stock, category: 'groceries' }` | `201` · `id 195` |
| Cambio | `PATCH /products/16` · `{ stock: 20 }` | `200` · registro actualizado |
| Eliminación | `DELETE /products/42` | `200` · `isDeleted: true` |

### Estados y errores

- **Cargando:** «Cargando productos…».
- **Error:** mensaje con status y botón «Reintentar».
- **Vacío:** «Sin resultados para «…». La API respondió 200 con total 0; no es un error.»
- **Datos:** tabla con precio, stock, marca «Reponer» y acciones.
- **Detalle 404:** mensaje `No encontrado (404). Product with id '999' not found` dentro de la vista.
- **Sin conexión:** status `0` se traduce como «No hay conexión con el mercado. Revisa tu red e inténtalo de nuevo.»
- **Servidor:** status `500` o superior se informa como error del servidor.

La API simula las escrituras: el alta responde con `id 195`, pero no conserva el cambio. Por eso el servicio actualiza el listado local con la respuesta; al recargar la página vuelven los 27 productos originales.

## Búsqueda y orden

El listado usa `httpResource`, por lo que la petición se repite cuando cambian las señales de búsqueda u orden:

- Búsqueda con `debounceTime(300)` y `distinctUntilChanged()`.
- Orden por precio ascendente o descendente con `sortBy=price`, `order` y `limit=3`.
- Contador «Reponer» estricto: `stock < 10`. Cooking Oil, con stock 10, no entra.

## Detalle

`/mercado/:id` recibe el parámetro con `input.required<string>()` gracias a `withComponentInputBinding()`. La lectura se hace con `get<Producto>()` y `subscribe` para mostrar de forma explícita los estados de carga, error y 404.

## Casos de prueba

| Caso | Acción | Resultado esperado |
| --- | --- | --- |
| C1 | Abrir `/mercado` | Primero «Cargando…»; luego 27 productos. Apple · 1.99 · stock 8 |
| C2 | Contador «Reponer» | 3: Apple (8), Eggs (9), Green Chili Pepper (3). Cooking Oil (10) no entra |
| C3 | Buscar `pepper` | 2: Green Bell Pepper (1.29) y Green Chili Pepper (0.99) |
| C4 | Buscar `zzz` | Mensaje de vacío; no es un error: la API responde 200 con total 0 |
| C5 | Orden precio descendente, 3 | Protein Powder 19.99 · Fish Steak 14.99 · Beef Steak 12.99 |
| C6 | Abrir `/mercado/26` | Green Chili Pepper · 0.99 · stock 3 · marcado «Reponer» |
| C7 | Abrir `/mercado/999` | Status 404; mensaje legible con `Product with id '999' not found` |
| C8 | Alta: Guayaba · 2.50 · stock 40 | POST 201 con id 195; el listado muestra 28 productos |
| C9 | Cambiar stock de Apple (16) a 20 | PATCH 200 con stock 20; «Reponer» pasa a 2 |
| C10 | Eliminar Water (42) | DELETE 200 con `isDeleted: true`; el listado vuelve a 27 |

## Ejecución

```bash
npm install
npm start
```

Abrir `http://localhost:4200/mercado`. Compilación de producción:

```bash
npm run build
```

En PowerShell, si `npx` está bloqueado, usar `npx.cmd ng build`.

## Repositorio

<https://github.com/BRYANMN0305/COM30_S07_taller06>
