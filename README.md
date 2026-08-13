# CursosOnline

Plataforma de cursos online (implementación de [SPEC.md](./SPEC.md)) construida con Next.js 16 (App Router) y Supabase.

## Puesta en marcha

### 1. Crear el proyecto de Supabase

1. Crea un proyecto en [supabase.com/dashboard](https://supabase.com/dashboard).
2. En **Project Settings → API**, copia `Project URL`, `anon public key` y `service_role key`.
3. Copia `.env.local.example` a `.env.local` y rellena esas tres claves (y el resto si vas a conectar Stripe/Mux/Resend).
4. Ejecuta las migraciones y el seed contra tu proyecto:

   ```bash
   npx supabase login
   npx supabase link --project-ref <tu-project-ref>
   npx supabase db push
   npx supabase db execute -f supabase/seed/seed.sql
   ```

   (O pega el contenido de `supabase/migrations/*.sql` y `supabase/seed/seed.sql`, en orden, en el SQL Editor del dashboard.)
5. En **Authentication → URL Configuration**, añade `http://localhost:3000/auth/callback` como redirect URL.
6. Si quieres login con Google, actívalo en **Authentication → Providers**.

### 2. Instalar y arrancar

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000).

### Integraciones externas (Stripe, Mux, Resend)

Mientras no configures `STRIPE_SECRET_KEY`, `MUX_TOKEN_ID`/`MUX_TOKEN_SECRET` o `RESEND_API_KEY` en `.env.local`, los adaptadores en `src/server/{payments,video,email}` funcionan en **modo simulado**:

- **Pagos**: comprar un curso de pago redirige a `/checkout/simulate`, que completa la matrícula igual que lo haría el webhook real de Stripe.
- **Vídeo**: subir un vídeo simula el progreso de subida y deja la lección lista con un vídeo de muestra público, sin necesidad de cuenta de Mux.
- **Email**: los envíos solo se registran en la consola del servidor.

Conecta las claves reales en `.env.local` para pasar a las integraciones reales; el código no necesita cambios.

## Estructura

- `supabase/migrations/`: esquema SQL, RLS y funciones (fuente de verdad del modelo de datos).
- `supabase/seed/`: categorías iniciales.
- `src/server/actions/`: Server Actions (mutaciones, siempre validando permisos en servidor).
- `src/server/queries/`: lecturas de datos para Server Components.
- `src/server/{payments,video,email}/`: adaptadores de integraciones externas.
- `src/app/`: rutas del App Router, agrupadas en `(public)`, `(auth)`, `(student)`, `(instructor)`.

## Comandos

```bash
npm run dev      # servidor de desarrollo
npm run build    # build de producción
npm run lint     # ESLint
npx tsc --noEmit # comprobación de tipos
```

## Alcance de esta primera entrega

Implementado: cuentas y roles, CRUD de cursos/temario, catálogo con búsqueda y filtros, inscripción gratuita y de pago (con Stripe simulado), reproductor con progreso/notas/velocidad, reembolsos, panel de instructor con ingresos y exportación CSV.

Pendiente de una siguiente iteración (el esquema de base de datos ya las contempla): valoraciones y preguntas, cupones de descuento, quizzes, materiales descargables por lección, certificados y facturas en PDF, panel de administración/moderación, notificaciones por email en todos los eventos del Módulo 9, e i18n multi-idioma.
