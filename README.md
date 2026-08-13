# CursosOnline

Plataforma de cursos online (implementación de [SPEC.md](./SPEC.md)) construida con Next.js 16 (App Router) y Supabase. Instructores publican cursos con temario en vídeo, estudiantes se inscriben gratis o de pago y consumen el contenido con seguimiento de progreso.

## Stack

- **Frontend/SSR**: Next.js 16 (App Router, React Server Components), React 19, TypeScript.
- **Estilos/UI**: Tailwind CSS 4 + shadcn/ui (sobre `@base-ui/react`) + `lucide-react`.
- **Backend**: Supabase — Postgres 15, Auth, Storage, Row Level Security (`@supabase/ssr`, `@supabase/supabase-js`).
- **Pagos**: Stripe (Checkout + Connect Express para payouts de instructores), webhook en `/api/webhooks/stripe`.
- **Vídeo**: Mux (subida directa, streaming HLS, webhook en `/api/webhooks/mux`).
- **Email transaccional**: Resend.
- **Validación**: Zod. **Fechas**: date-fns.

Mientras Stripe/Mux/Resend no estén configurados, esas tres integraciones funcionan en **modo simulado** (ver [más abajo](#integraciones-externas-stripe-mux-resend)), así que el proyecto arranca de punta a punta solo con Supabase.

## Puesta en marcha

### 1. Crear el proyecto de Supabase

1. Crea un proyecto en [supabase.com/dashboard](https://supabase.com/dashboard).
2. En **Project Settings → API**, copia `Project URL`, `anon public key` y `service_role key`.
3. Copia `.env.local.example` a `.env.local` y rellena esas tres claves (y el resto si vas a conectar Stripe/Mux/Resend, ver tabla abajo).
4. Ejecuta las migraciones y el seed contra tu proyecto:

   ```bash
   npx supabase login
   npx supabase link --project-ref <tu-project-ref>
   npx supabase db push
   npx supabase db execute -f supabase/seed/seed.sql
   ```

   (O pega el contenido de `supabase/migrations/*.sql`, en orden, y luego `supabase/seed/seed.sql` en el SQL Editor del dashboard — ver [orden de migraciones](#migraciones-orden-y-contenido).)
5. En **Authentication → URL Configuration**, añade `http://localhost:3000/auth/callback` como redirect URL.
6. Si quieres login con Google, actívalo en **Authentication → Providers**.

### 2. Instalar y arrancar

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

### Variables de entorno

| Variable | Requerida | Descripción |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | URL del proyecto Supabase. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sí | Clave pública `anon`, usada en cliente y servidor con RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | Sí | Clave `service_role`; solo se usa en servidor (webhooks, jobs) para saltarse RLS. |
| `STRIPE_SECRET_KEY` | No | Sin ella, los pagos corren en modo simulado. |
| `STRIPE_WEBHOOK_SECRET` | No | Firma del webhook `/api/webhooks/stripe`. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | No | Clave pública de Stripe Checkout. |
| `STRIPE_PLATFORM_FEE_PERCENT` | No (default `10`) | % de comisión de la plataforma sobre cada venta. |
| `MUX_TOKEN_ID` / `MUX_TOKEN_SECRET` | No | Sin ellas, la subida de vídeo corre en modo simulado. |
| `MUX_WEBHOOK_SECRET` | No | Firma del webhook `/api/webhooks/mux`. |
| `MUX_SIGNING_KEY_ID` / `MUX_SIGNING_KEY_PRIVATE` | No | Firma de URLs de reproducción (playback tokens). |
| `RESEND_API_KEY` | No | Sin ella, los emails solo se registran en consola. |
| `RESEND_FROM_EMAIL` | No | Remitente de los emails transaccionales. |
| `NEXT_PUBLIC_APP_URL` | Sí | Base URL de la app (`http://localhost:3000` en desarrollo). |

### Integraciones externas (Stripe, Mux, Resend)

Mientras no configures `STRIPE_SECRET_KEY`, `MUX_TOKEN_ID`/`MUX_TOKEN_SECRET` o `RESEND_API_KEY` en `.env.local`, los adaptadores en `src/server/{payments,video,email}` (gobernados por los flags de `src/config/env.ts`) funcionan en **modo simulado**:

- **Pagos**: comprar un curso de pago redirige a `/checkout/simulate`, que completa la matrícula igual que lo haría el webhook real de Stripe.
- **Vídeo**: subir un vídeo simula el progreso de subida y deja la lección lista con un vídeo de muestra público, sin necesidad de cuenta de Mux.
- **Email**: los envíos solo se registran en la consola del servidor.

Conecta las claves reales en `.env.local` para pasar a las integraciones reales; el código no necesita cambios.

## Estructura del proyecto

```
src/
  app/
    (public)/          catálogo y ficha de curso — sin sesión requerida
      courses/
    (auth)/             login, registro
      login/ signup/
    (student)/          dashboard, aprendizaje, compras, perfil — requiere sesión
      dashboard/ learn/[courseId]/[lessonId]/ purchases/ profile/
    (instructor)/       CRUD de cursos, currículo, ganancias — requiere rol instructor/admin
      instructor/courses/ instructor/earnings/
    api/
      webhooks/stripe/  webhook de pagos (checkout.session.completed, etc.)
      webhooks/mux/     webhook de vídeo (asset.ready, etc.)
      instructor/courses/[courseId]/students-csv/  export CSV de alumnos
    auth/callback/       intercambio de código OAuth/magic link de Supabase
  server/
    actions/            Server Actions (mutaciones; siempre validan permisos en servidor)
    queries/             lecturas de datos para Server Components
    payments/ video/ email/   adaptadores de integraciones externas (real ⇄ simulado)
    rate-limit.ts, audit.ts    utilidades de servidor compartidas
  lib/
    supabase/            clientes Supabase (browser, server, admin, middleware)
    validation/           esquemas Zod (auth, cursos)
    format.ts, utils.ts
  components/            componentes de UI compartidos (course-card, enroll-button, ...)
    ui/                  primitivas shadcn/ui
  config/env.ts           flags de integraciones configuradas + config derivada de env vars
  types/database.ts       tipos generados/definidos del esquema de Supabase
supabase/
  migrations/             esquema SQL, RLS y funciones (fuente de verdad del modelo de datos)
  seed/                   categorías iniciales
  scripts/                scripts SQL de mantenimiento, no son migraciones (ver abajo)
```

### Migraciones: orden y contenido

Las migraciones son secuenciales y algunas dependen de objetos creados por las anteriores; deben aplicarse en este orden (es el orden que sigue `supabase db push`):

| # | Archivo | Contenido |
| --- | --- | --- |
| 1 | `20260101000001_extensions.sql` | Extensiones de Postgres: `pgcrypto`, `pg_trgm`, `unaccent`. |
| 2 | `20260101000002_tables.sql` | Tablas base: `profiles`, `categories`, `courses`, `sections`, `lessons`, `enrollments`, `lesson_progress`, `reviews`, `payouts`, `webhook_events`, etc. |
| 3 | `20260101000003_functions_triggers.sql` | Triggers de `updated_at`, alta de perfil al registrarse, réplica de `role` al JWT, `slugify` y generación de slugs únicos. |
| 4 | `20260101000004_rls.sql` | Row Level Security en todas las tablas (políticas por rol/propietario). |
| 5 | `20260101000005_storage.sql` | Buckets de Storage (`avatars`, `thumbnails`, `lesson-materials`) y sus políticas. |
| 6 | `20260101000006_rate_limits.sql` | Tabla `auth_rate_limits` para limitar intentos de login/reenvíos. |
| 7 | `20260101000007_reorder_functions.sql` | Funciones para reordenar secciones/lecciones del temario. |
| 8 | `20260101000008_catalog_view.sql` | Vistas públicas `course_catalog` y `course_curriculum`. |
| 9 | `20260101000009_add_courses_category_id.sql` | Parche idempotente: añade `courses.category_id` si faltara (fix de un despliegue remoto desincronizado). |

Después de las migraciones, `supabase/seed/seed.sql` carga las categorías iniciales.

### Scripts de mantenimiento (`supabase/scripts/`)

No son migraciones (no se aplican con `supabase db push`); son SQL de un solo uso para operar la base remota desde el SQL Editor:

- **`reset_remote_db.sql`** — ⚠️ destructivo. Borra buckets/políticas de Storage y hace `drop schema public cascade` + recreación con los grants por defecto de Supabase. Úsalo solo para empezar de cero en un proyecto sin datos importantes, seguido de volver a aplicar las migraciones en orden.
- **`fix_public_grants.sql`** — no destructivo, idempotente. Repara errores tipo `permission denied for schema public` re-otorgando permisos a `anon`/`authenticated`/`service_role` sobre lo que ya existe en el esquema `public`.

## Comandos

```bash
npm run dev      # servidor de desarrollo
npm run build    # build de producción
npm run start    # servir el build de producción
npm run lint     # ESLint
npx tsc --noEmit # comprobación de tipos
```

## Alcance de esta primera entrega

Implementado: cuentas y roles, CRUD de cursos/temario, catálogo con búsqueda y filtros, inscripción gratuita y de pago (con Stripe simulado), reproductor con progreso/notas/velocidad, reembolsos, panel de instructor con ingresos y exportación CSV.

Pendiente de una siguiente iteración (el esquema de base de datos ya las contempla): valoraciones y preguntas, cupones de descuento, quizzes, materiales descargables por lección, certificados y facturas en PDF, panel de administración/moderación, notificaciones por email en todos los eventos del Módulo 9, e i18n multi-idioma.

Detalle completo de alcance y flujos de usuario en [SPEC.md](./SPEC.md).
