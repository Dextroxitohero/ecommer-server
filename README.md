# ecommerce-backend

API REST del catálogo digital de moda y accesorios (baseline v1.1). Node.js + Express 5 + TypeScript strict + PostgreSQL local con `pg` (sin ORM, sin pool) + Zod.

- Cliente: repositorio independiente `ecommerce-frontend` (Next.js en `http://localhost:3001`).

> Proyecto de desarrollo local. No es una API de producción: los endpoints admin no tienen autenticación y no deben exponerse públicamente.

## Requisitos

- Node.js 22 LTS (ver `.nvmrc`) y npm.
- PostgreSQL 15 o superior instalado directamente en el equipo (en Windows, el instalador oficial; en macOS, Postgres.app o equivalente). Sin Docker.

## 1. Crear usuario y base de desarrollo

Con un superusuario de PostgreSQL ejecutar una sola vez:

```bash
psql -h 127.0.0.1 -U postgres -f scripts/sql/create-dev-database.sql
```

El script crea el rol `catalog_dev` (LOGIN, sin superusuario, sin CREATEDB/CREATEROLE) y la base `catalog_dev` de su propiedad. La contraseña `local_dev_only` es un ejemplo exclusivo para desarrollo local; puedes cambiarla en el script y en `.env`.

## 2. Configurar entorno

```bash
cp .env.example .env      # PowerShell: Copy-Item .env.example .env
```

| Variable | Default | Descripción |
|---|---|---|
| `NODE_ENV` | `development` | `development` o `production` |
| `HOST` | `127.0.0.1` | Interfaz de escucha (loopback) |
| `PORT` | `5000` | Puerto HTTP |
| `DATABASE_URL` | — | `postgresql://usuario:clave@127.0.0.1:5432/catalog_dev` |
| `CORS_ORIGIN` | — | Origen exacto del frontend, p. ej. `http://localhost:3001` |
| `ENABLE_DEMO_ADMIN` | `false` | Habilita `/api/v1/admin/*` sólo si `NODE_ENV=development` |
| `DB_CONNECT_TIMEOUT_MS` | `3000` | Timeout de conexión por cliente |
| `DB_STATEMENT_TIMEOUT_MS` | `5000` | `statement_timeout` de PostgreSQL |

`.env` está en `.gitignore`; no versionar credenciales. La configuración se valida al arrancar (Zod) y los errores sólo muestran nombres de variables, nunca valores. Si el admin está habilitado con un `HOST` que no es loopback, la API se niega a arrancar.

## 3. Instalar, migrar y cargar datos

```bash
npm ci
npm run db:migrate
npm run db:seed
```

- `db:migrate` aplica en orden los archivos de `migrations/` que falten (tabla `schema_migrations`), cada uno en su propia transacción.
- `db:seed` sólo corre con `NODE_ENV=development`. **Procedimiento de recarga:** en una única transacción vacía (`TRUNCATE`) las cinco tablas del catálogo, inserta el dataset determinista y valida invariantes (producto activo ⇒ categoría activa, marca activa si existe y al menos una variante activa; máximo 50 variantes y 20 imágenes por producto). Si algo falla, se revierte todo. Repetirlo produce exactamente los mismos datos e IDs. **Elimina también categorías/marcas creadas desde el admin.**
- Perfil ampliado opcional para mediciones (reemplaza al base, no se mezclan): `npm run db:seed -- --profile=extended`.

Dataset base: 8 categorías (1 inactiva), 10 marcas ficticias (1 inactiva), 120 productos (82 activos, 18 draft, 20 archived; 10 activos agotados; 4 sin imágenes; 8 sin marca), 395 variantes (19 inactivas) y 331 imágenes.

### Imágenes

El seed sólo referencia rutas locales `/assets/catalog/<categoria>/<categoria>-NN.jpg` (6 por categoría, 48 archivos). La lista completa está en [`seeds/image-manifest.json`](./seeds/image-manifest.json); el seed falla si referencia una ruta fuera del manifiesto. Los archivos deben existir en `ecommerce-frontend/public/assets/catalog/` , con contenido sintético o con licencia; no usar capturas de referencia como fotos de producto. El backend nunca descarga imágenes.

## 4. Arrancar

```bash
npm run dev        # desarrollo con recarga (tsx watch)
npm run build      # compila a dist/
npm start          # ejecuta dist/server.js
```

Al arrancar se comprueba la DB con una conexión temporal; si no responde, el proceso termina con error. Con SIGINT/SIGTERM deja de aceptar conexiones y espera hasta 10 s a que terminen las peticiones en curso.

Calidad: `npm run lint`, `npm run typecheck`, `npm run format:check`.

### Admin local

Para probar altas desde el frontend: `NODE_ENV=development`, `ENABLE_DEMO_ADMIN=true`, `HOST=127.0.0.1` y reiniciar. Con el admin deshabilitado (por defecto) las rutas admin responden 404.

## 5. Endpoints (v1)

| Método | Ruta | Éxito |
|---|---|---|
| GET | `/health` | 200 `{"status":"ok"}` · 503 si la DB no responde |
| GET | `/api/v1/categories` | 200 `Result<Category[]>` (activas) |
| GET | `/api/v1/brands` | 200 `Result<Brand[]>` (activas) |
| GET | `/api/v1/products` | 200 `Page<ProductSummary>` |
| GET | `/api/v1/products/:slug` | 200 `Result<ProductDetail>` |
| GET | `/api/v1/admin/categories` | 200 `Result<Category[]>` (todas) |
| POST | `/api/v1/admin/categories` | 201 `Result<Category>` |
| GET | `/api/v1/admin/brands` | 200 `Result<Brand[]>` (todas) |
| POST | `/api/v1/admin/brands` | 201 `Result<Brand>` |

Parámetros de `/api/v1/products`: `q`, `category`, `brand`, `minPriceCents`, `maxPriceCents`, `inStock`, `sort` (`newest`|`price_asc`|`price_desc`|`name_asc`), `page`, `limit` (≤ 50). Parámetros desconocidos o inválidos ⇒ 400.

Reglas del contrato:

- JSON UTF-8, campos camelCase, IDs UUID, fechas ISO 8601 UTC. Importes enteros en centavos MXN (`129900` = $1,299.00).
- Un producto es público si está `active`, su categoría está activa, su marca (si tiene) está activa y tiene al menos una variante activa. El detalle sólo incluye variantes activas; los agotados siguen visibles. Slug inexistente o no público ⇒ 404.
- `minPriceCents`/`maxPriceCents` del resumen se calculan sobre todas las variantes activas; `inStock` = alguna variante activa con stock > 0; `thumbnailUrl` = primera imagen por `position` o `null`.
- `q` (≤ 120) busca en nombre, descripción o SKU de variante activa, sin distinguir mayúsculas. Filtros combinados con AND; `category` y `brand` son slugs. Los límites de precio son inclusivos y aplican a una misma variante activa; con `inStock=true` esa variante debe tener stock. `inStock=false` = producto sin variantes activas con stock.
- Orden por defecto `newest`; el precio para ordenar es `minPriceCents`, nulos al final, desempate por ID. `page` desde 1, `limit` 12 por defecto; `totalPages = ceil(total/limit)` (0 sin resultados); página fuera de rango ⇒ 200 con `data: []`.
- Alta: exactamente `{ name, slug, isActive }`. `name` 2–120 sin espacios externos; `slug` 2–120 en minúsculas ASCII, números y guiones simples; `isActive` booleano. Slug duplicado ⇒ 409.

Ejemplos manuales (Bruno, Insomnia o curl):

```bash
curl "http://127.0.0.1:5000/api/v1/products?q=tenis&category=calzado&inStock=true&sort=price_asc"
curl "http://127.0.0.1:5000/api/v1/products/tenis-aurora-cal"
curl -X POST http://127.0.0.1:5000/api/v1/admin/categories \
  -H "Content-Type: application/json" \
  -d '{"name":"Accesorios de viaje","slug":"accesorios-de-viaje","isActive":true}'
```

Errores: `{ "error": { "code", "message", "details?" } }` con `VALIDATION_ERROR` (400), `NOT_FOUND` (404), `CONFLICT` (409), `INTERNAL_ERROR` (500), `SERVICE_UNAVAILABLE` (503).

## Decisiones de diseño

- **Conexión por operación, sin pool.** `src/db/executor.ts` expone `query()` (un `pg.Client` nuevo por operación: connect → consulta → `end()` en `finally`) y `transaction()` (un único cliente para `BEGIN … COMMIT/ROLLBACK`). Es una simplificación explícita para desarrollo local con baja carga, no una recomendación para producción.
- **Listado consistente.** Count y página usan el mismo `WHERE` y se ejecutan en una transacción `REPEATABLE READ READ ONLY` con un solo cliente. Agregados de precio/stock y miniatura vía `LATERAL` (una fila por producto, sin N+1). El detalle es una única consulta con `json_agg`.
- **SQL siempre parametrizado.** Fragmentos constantes + placeholders; ordenamiento y tablas por whitelist; `LIKE` con comodines escapados.
- **Unicidad en PostgreSQL.** El 409 de slug duplicado proviene del constraint `UNIQUE` (correcto también con peticiones concurrentes).
- **`updated_at` por triggers** en las cinco tablas.
- **Categorías y marcas** comparten implementación (`src/shared/catalog-item/`) parametrizada por tabla.
- Logs JSON por petición (request ID, método, ruta sin query, status, duración); nunca payloads ni URI/contraseña de DB.

## Restricciones del baseline

Fuera de alcance: CRUD de productos por HTTP, edición/eliminación de categorías y marcas, autenticación, Gateway, balanceo, `pg.Pool`, múltiples instancias, NestJS, Redis, Docker, testing automatizado y CI/CD. Sin suites de pruebas: la verificación es manual.

## Procedencia

Datos del seed 100 % sintéticos: marcas y productos ficticios, sin datos personales. Dependencias de npm con versiones fijadas en `package-lock.json`. Antes de presentar el material, verificar las reglas de Project Dawn sobre preparación de materiales.

## Verificación registrada

Sólo se listan comprobaciones realmente ejecutadas (2026-11-30, Windows 11, Node 22.17.1, PostgreSQL 19.0 local). Revisión manual con scripts ad hoc (`fetch` + consultas SQL de contraste) fuera del repositorio; no hay suite automatizada.

| Área | Resultado |
|---|---|
| Calidad | `npm run lint`, `npm run typecheck`, `npm run build`, `npm run format:check`: sin errores. `npm audit --omit=dev`: 0 vulnerabilidades |
| Migración | `001_initial_schema.sql` aplicada; 5 tablas, índices y constraints presentes. Sondas manuales: combinación talla/color duplicada (con NULL) rechazada, talla vacía rechazada, URL con `..` rechazada, borrado de categoría referenciada bloqueado (RESTRICT), trigger `updated_at` activo |
| Seed | Carga base dos veces seguidas con el mismo hash de datos (determinista). 8 categorías, 10 marcas, 120 productos, 395 variantes, 331 imágenes |
| Endpoints | 79 comprobaciones manuales correctas: envoltorios y formas camelCase; visibilidad (draft/archived/marca o categoría inactiva ⇒ 404 y fuera del listado); agregados de precio/stock/miniatura idénticos a SQL; orden `newest`/`price_asc`/`price_desc`/`name_asc` estable entre páginas; búsqueda `q` en nombre/descripción/SKU activo sin distinguir mayúsculas y con `%` literal; filtros de precio + `inStock` sobre la misma variante; página fuera de rango ⇒ 200 `data: []`; 13 casos de query inválida ⇒ 400 |
| Admin | Listado completo; alta 201 con `trim`; slug duplicado 409; 8 altas concurrentes con el mismo slug ⇒ exactamente un 201 y siete 409; 10 payloads inválidos (propiedad desconocida, tipos, formato de slug, JSON malformado, Content-Type, body > 256 KB) ⇒ 400; PATCH ⇒ 404; admin deshabilitado ⇒ 404; `HOST=0.0.0.0` con admin ⇒ la API no arranca; `NODE_ENV=production` ⇒ admin deshabilitado |
| Conexiones | 0 sesiones de la API en `pg_stat_activity` en reposo tras las pruebas. Caída de DB simulada tras el arranque (proxy TCP cortado): `/health` y `/products` ⇒ 503, recuperación ⇒ 200. Logs sin contraseña ni URI de DB |
| CORS | Origen configurado recibe `Access-Control-Allow-Origin`; otro origen no |
| Integración | Storefront Next.js (`/products`, `/products/:slug`) renderiza datos reales de la API en el puerto 5000 |

Pendiente / no verificado:

- Archivos de imagen: `ecommerce-frontend/public/assets/catalog/` aún no contiene los 48 archivos de `seeds/image-manifest.json`.
- Altas desde la UI de admin del frontend: las páginas admin aún no existen.
- Apagado por SIGINT/SIGTERM con peticiones en curso: implementado, no comprobado de forma instrumentada.
