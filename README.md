# Dashboard de Reciclaje

Aplicación full-stack para visualizar el control de stock de materia prima (MP), semielaborados (SEMI) y producto terminado (PT) a partir del archivo Excel `Control de MP Y PT 2026.xlsx`.

## Stack

- **Monorepo:** pnpm workspaces (`apps/api`, `apps/web`)
- **Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Recharts, React Query
- **Backend:** NestJS, TypeScript, Prisma, PostgreSQL, JWT, ExcelJS
- **Base de datos:** PostgreSQL 16 (Docker Compose)

## Requisitos

- Node.js 20 o superior
- pnpm
- Docker Desktop (para PostgreSQL)

## Puesta en marcha

Todos los comandos se ejecutan desde la raíz del proyecto, salvo que se indique otra cosa.

### 1. Base de datos

```bash
docker compose up -d
```

Levanta PostgreSQL en el puerto 5432 (usuario `reciclaje`, base `reciclaje_db`).

### 2. Instalar dependencias

```bash
pnpm install
```

Si pnpm pide aprobar scripts de compilación (bcrypt, prisma), ejecutá `pnpm approve-builds` y aprobalos.

### 3. Variables de entorno

Copiá las plantillas y ajustá los valores si hace falta:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

| Archivo | Variable | Descripción |
| --- | --- | --- |
| `apps/api/.env` | `DATABASE_URL` | Cadena de conexión a PostgreSQL |
| `apps/api/.env` | `JWT_SECRET` | Secreto para firmar los tokens JWT |
| `apps/web/.env.local` | `NEXT_PUBLIC_API_URL` | URL base de la API (`http://localhost:3001/api`) |

### 4. Migraciones y usuario inicial

```bash
cd apps/api
pnpm prisma migrate deploy
pnpm prisma generate
pnpm seed
cd ../..
```

El seed crea el usuario administrador:

- **Email:** `admin@recicla.com`
- **Contraseña:** `admin123`

### 5. Ejecutar

En dos terminales distintas:

```bash
pnpm dev:api   # API en http://localhost:3001/api
pnpm dev:web   # Web en http://localhost:3000
```

Abrí `http://localhost:3000`, iniciá sesión y, desde **Importar**, subí el archivo Excel.

## Funcionalidades

- **Login** con JWT; las rutas del dashboard requieren sesión.
- **Importar:** carga del Excel (drag and drop) con upsert por material y fecha, y historial de las últimas 20 importaciones.
- **Vista General:** KPIs (stock MP/SEMI/PT, producción del período, eficiencia), evolución diaria del stock y filtro por fechas.
- **Análisis:** indicador de eficiencia, consumo por subcategoría (PEAD/PEBD/PP), ingreso vs. consumo y tabla de rendimiento por material.
- **Detalle operativo:** tabla paginada (50 por página) con filtros por fecha, categoría, subcategoría y material.

## Convenciones y criterios de cálculo

- Todas las cantidades se expresan en **kg**. Los semielaborados vienen en toneladas en el Excel y se convierten (×1000).
- Los números se muestran con formato es-AR (punto como separador de miles, coma decimal).
- **Producción del período:** suma del consumo de materia prima en el rango de fechas.
- **Eficiencia:** consumo de MP / ingreso de MP × 100 en el rango de fechas.
- **Stock actual:** último registro de cada material dentro del rango de fechas.
- La subcategoría de la materia prima y los semielaborados se infiere por nombre: SOP/FLAKE → PEAD, FILM/STRETCH → PEBD, resto → PP.
- Reimportar el mismo archivo no duplica datos (upsert por material + fecha).

## Endpoints principales

Todos bajo el prefijo `/api`. Excepto el login, requieren `Authorization: Bearer <token>`.

| Método | Ruta | Descripción |
| --- | --- | --- |
| POST | `/auth/login` | Devuelve el token JWT |
| GET | `/auth/me` | Usuario autenticado |
| POST | `/import/excel` | Importa el Excel (campo `file`) |
| GET | `/import/history` | Últimas 20 importaciones |
| GET | `/dashboard/stock` | Stock por categoría (`from`, `to`) |
| GET | `/dashboard/production` | Producción y eficiencia (`from`, `to`) |
| GET | `/dashboard/evolution` | Stock diario por categoría (`from`, `to`) |
| GET | `/dashboard/by-subcategory` | Ingreso y consumo por subcategoría (`from`, `to`) |
| GET | `/dashboard/performance` | Rendimiento por material (`from`, `to`, `limit`) |
| GET | `/dashboard/records` | Registros paginados (`page`, `from`, `to`, `category`, `subcategory`, `materialId`) |
| GET | `/dashboard/materials` | Listado de materiales |

## Problemas frecuentes

- **`ECONNREFUSED` en la API:** Docker Desktop o el contenedor de PostgreSQL no están corriendo (`docker compose up -d`).
- **Error de CORS o login que no responde:** verificá que `apps/web/.env.local` exista y reiniciá `pnpm dev:web` después de crearlo.
- **Puerto 3000 ocupado:** cerrá el otro proceso (`lsof -i :3000`); la API solo acepta CORS desde `http://localhost:3000`.
