# SPEC.md

## 1. Visión del producto

### Propósito

Plataforma web de cursos online (estilo Udemy/Gumroad) donde instructores independientes publican y venden cursos en vídeo con lecciones estructuradas, y los estudiantes los compran, los consumen y siguen su progreso desde un panel propio.

### Problema que resuelve

- Un instructor independiente que hoy vende cursos por email o Drive no tiene alojamiento de vídeo, control de acceso ni cobro automatizado: la plataforma cubre publicación, venta y entrega en un único flujo.
- Un estudiante que compra cursos dispersos no tiene un lugar único donde acceder a su contenido pagado ni ver qué lecciones ha completado.

### Alcance verificable (v1)

- La plataforma soporta exactamente dos roles: `instructor` y `estudiante`; cada cuenta tiene al menos uno y puede tener ambos.
- Un instructor puede crear un curso con al menos: título, descripción, precio en EUR, imagen de portada y una lista ordenada de lecciones con vídeo.
- Un curso solo es visible en el catálogo público si su estado es `publicado`.
- Un estudiante solo puede reproducir las lecciones de un curso si existe una inscripción pagada (o el curso tiene precio 0) asociada a su cuenta.
- El sistema registra por estudiante y lección si está completada, y muestra un porcentaje de progreso por curso.
- Se construye con Next.js (frontend y rutas de servidor) y Supabase (autenticación, base de datos PostgreSQL con RLS y almacenamiento de vídeos e imágenes).

### Fuera de alcance en v1

- No incluye certificados, exámenes calificados, foros, suscripciones recurrentes, apps móviles nativas ni programa de afiliados.

## 2. Usuarios y casos de uso

### Rol 1: Instructor

Persona que crea y vende cursos en la plataforma. Se autentica con Supabase Auth y tiene un perfil con `role = 'instructor'`.

1. **Crear y publicar un curso**: el instructor crea un curso con título, descripción, precio en EUR e imagen de portada, añade al menos una lección con vídeo y pulsa "Publicar". Verificable: un curso solo pasa a estado `published` si tiene título, precio ≥ 0, portada y ≥ 1 lección con vídeo subido; en caso contrario la plataforma muestra el error correspondiente y el curso permanece en `draft`.
2. **Subir y ordenar lecciones**: el instructor sube archivos de vídeo (MP4, ≤ 2 GB) a Supabase Storage y reordena las lecciones mediante arrastrar y soltar. Verificable: tras reordenar, el nuevo orden persiste en base de datos y se muestra igual al recargar la página.
3. **Consultar ventas e ingresos**: el instructor accede a un panel donde ve el número de compras, los ingresos netos y la lista de estudiantes inscritos por curso. Verificable: la suma de ingresos mostrada coincide con el total de pagos en estado `completed` asociados a sus cursos.

### Rol 2: Estudiante

Persona que compra cursos y los consume. Perfil con `role = 'student'` (rol por defecto al registrarse).

1. **Explorar y comprar un curso**: el estudiante busca cursos por título o categoría, abre la ficha del curso y completa el pago con Stripe Checkout. Verificable: al confirmarse el pago se crea un registro en `enrollments` y el estudiante obtiene acceso inmediato a todas las lecciones del curso.
2. **Ver lecciones y registrar progreso**: el estudiante reproduce las lecciones en el reproductor de la plataforma y marca lecciones como completadas. Verificable: el porcentaje de progreso mostrado equivale a (lecciones completadas / lecciones totales) × 100 y se conserva entre sesiones y dispositivos.
3. **Acceder a su biblioteca y solicitar reembolso**: el estudiante consulta la lista de cursos comprados y puede solicitar reembolso dentro de los 14 días posteriores a la compra. Verificable: el botón de reembolso solo está disponible si han pasado menos de 14 días desde el pago y el progreso del curso es inferior al 30 %; en caso contrario aparece deshabilitado con el motivo.

### No usuarios (fuera de alcance en v1)

- Administradores de plataforma con moderación de contenido.
- Usuarios anónimos: pueden ver el catálogo y las lecciones marcadas como `preview`, pero no comprar ni registrar progreso.

## 3. Funcionalidades

### Módulo 1: Cuentas y roles

- El usuario puede registrarse con email y contraseña o con Google (OAuth de Supabase Auth).
- El sistema exige verificación de email antes de permitir publicar cursos o realizar compras.
- El usuario elige un rol al registrarse: `student` o `instructor`; el rol se guarda en la tabla `profiles`.
- Un usuario con rol `instructor` conserva todas las capacidades de `student` (puede comprar e inscribirse en cursos ajenos).
- El usuario puede solicitar el cambio de `student` a `instructor` desde su perfil; el cambio es inmediato y no requiere aprobación manual.
- El usuario puede editar nombre público, avatar (máx. 2 MB, JPG/PNG/WebP) y biografía (máx. 500 caracteres).
- El sistema impide que un usuario acceda a rutas de instructor (`/instructor/*`) si su rol no es `instructor`, devolviendo redirección a `/dashboard`.

### Módulo 2: Creación y gestión de cursos (instructor)

- El instructor puede crear un curso indicando, como campos obligatorios: título (5–80 caracteres), descripción corta (máx. 160 caracteres), categoría (de una lista cerrada), nivel (principiante / intermedio / avanzado) y precio.
- El sistema genera un `slug` único a partir del título; si ya existe, añade un sufijo numérico.
- El instructor puede fijar el precio entre 0 y 999 EUR; el valor 0 marca el curso como gratuito.
- El instructor puede subir una imagen de portada (mín. 1280×720 px, máx. 5 MB).
- El curso solo puede pasar a estado `published` si cumple: portada subida, descripción larga ≥ 200 caracteres, al menos 1 sección y al menos 3 lecciones con contenido válido.
- El instructor puede despublicar un curso; los estudiantes ya inscritos conservan el acceso completo.
- El instructor solo puede editar o eliminar cursos cuyo `owner_id` coincide con su usuario (garantizado por políticas RLS en Supabase).
- El instructor puede eliminar un curso únicamente si tiene 0 inscripciones; en caso contrario solo puede archivarlo.

### Módulo 3: Currículo, lecciones y materiales

- El instructor puede crear secciones dentro de un curso y ordenarlas mediante arrastrar y soltar; el nuevo orden persiste tras recargar la página.
- El instructor puede añadir lecciones de tipo `video`, `texto` o `quiz` dentro de una sección.
- El instructor puede subir vídeos de hasta 2 GB a Supabase Storage; el sistema rechaza formatos distintos de MP4, MOV y WebM.
- El sistema muestra el estado de subida en porcentaje y permite reanudar una subida interrumpida.
- El instructor puede marcar hasta 3 lecciones por curso como "vista previa gratuita", accesibles sin compra.
- El instructor puede adjuntar hasta 10 materiales descargables por lección (PDF, ZIP, máx. 50 MB cada uno).
- El instructor puede crear quizzes con preguntas de opción múltiple, indicando una única respuesta correcta y una nota de aprobado (por defecto 70%).
- El sistema calcula y muestra la duración total del curso como la suma de duraciones de sus lecciones de vídeo.

### Módulo 4: Catálogo y descubrimiento (estudiante)

- El estudiante puede ver el catálogo de cursos publicados con paginación de 12 resultados por página.
- El estudiante puede buscar cursos por texto libre que coincida con título o descripción, con resultados en menos de 1 s para catálogos de hasta 10.000 cursos.
- El estudiante puede filtrar por categoría, nivel, precio (gratis / pago) y valoración mínima, y combinar varios filtros a la vez.
- El estudiante puede ordenar los resultados por: más recientes, más vendidos, mejor valorados o precio ascendente/descendente.
- El sistema muestra en la ficha del curso: portada, instructor, precio, número de estudiantes, valoración media, duración total, currículo completo y lecciones de vista previa.
- El sistema oculta del catálogo público todo curso en estado `draft` o `archived`.

### Módulo 5: Compra e inscripción

- El estudiante puede comprar un curso de pago mediante Stripe Checkout y queda inscrito automáticamente cuando el webhook confirma el pago.
- El estudiante puede inscribirse en un curso gratuito con un solo clic, sin pasar por el flujo de pago.
- El sistema impide comprar dos veces el mismo curso: si ya existe inscripción, el botón muestra "Ir al curso".
- El estudiante puede aplicar un cupón de descuento válido; el sistema rechaza cupones caducados, agotados o no aplicables al curso.
- El instructor puede crear cupones con porcentaje de descuento (1–100%), fecha de expiración y límite de usos.
- El estudiante puede solicitar reembolso dentro de los 14 días posteriores a la compra si ha consumido menos del 30% del curso; el reembolso revoca el acceso.
- El sistema genera una factura en PDF descargable por cada compra completada.

### Módulo 6: Consumo del curso y progreso

- El estudiante inscrito puede reproducir cualquier lección del curso desde el reproductor, con control de velocidad (0,5x–2x).
- El sistema guarda la posición de reproducción cada 10 segundos y reanuda el vídeo en ese punto al volver.
- El sistema marca una lección de vídeo como completada cuando se ha visto al menos el 90% de su duración.
- El estudiante puede marcar o desmarcar manualmente una lección como completada.
- El sistema muestra el porcentaje de progreso del curso, calculado como lecciones completadas / lecciones totales.
- El estudiante puede tomar notas asociadas a una marca de tiempo del vídeo y consultarlas después en una lista ordenada.
- El estudiante puede obtener un certificado de finalización en PDF cuando el progreso alcanza el 100%.
- El sistema entrega los vídeos mediante URLs firmadas con caducidad máxima de 60 minutos, denegando el acceso a usuarios no inscritos.

### Módulo 7: Valoraciones y preguntas

- El estudiante puede publicar una valoración de 1 a 5 estrellas más un comentario (máx. 1.000 caracteres) solo si está inscrito y ha completado al menos el 10% del curso.
- El sistema permite una única valoración por estudiante y curso, editable durante los 30 días siguientes.
- El sistema recalcula la valoración media del curso tras cada valoración nueva o editada.
- El estudiante puede publicar preguntas en una lección y el instructor puede responderlas; las respuestas del instructor se marcan con distintivo.
- El instructor puede reportar una valoración o pregunta ofensiva; la queda pendiente de revisión y se oculta si un administrador la aprueba.

### Módulo 8: Panel del instructor y analítica

- El instructor puede ver un panel con ingresos totales, ingresos del mes, número de inscripciones y valoración media por curso.
- El sistema muestra una gráfica de inscripciones e ingresos por día de los últimos 30 días.
- El instructor puede ver la tasa de finalización de cada curso y las lecciones con mayor abandono.
- El instructor puede exportar la lista de sus estudiantes inscritos en CSV (nombre, email, fecha de inscripción, progreso).
- El sistema muestra los ingresos netos aplicando la comisión de plataforma del 10% y descuenta las compras reembolsadas.

### Módulo 9: Notificaciones

- El sistema envía email al estudiante al confirmarse una compra, con enlace directo al curso.
- El sistema envía email al instructor cuando recibe una nueva inscripción, valoración o pregunta.
- El sistema envía email al estudiante cuando el instructor añade nuevas lecciones a un curso en el que está inscrito.
- El usuario puede desactivar cada tipo de notificación por email de forma independiente desde sus preferencias.

## 4. Flujos de usuario

### Flujo 1: Registro e ingreso (ambos roles)

**Happy path**
1. El visitante entra a `/signup` y elige "Aprender" o "Enseñar"; el rol seleccionado se guarda en el campo `profiles.role` con valor `student` o `instructor`.
2. Introduce email y contraseña (mínimo 8 caracteres, al menos 1 dígito) o usa "Continuar con Google".
3. Supabase Auth crea el usuario y envía email de verificación; la UI muestra la pantalla "Revisa tu correo".
4. Al hacer clic en el enlace del email (válido 24 h), la sesión queda activa y se redirige a `/dashboard` (estudiante) o `/instructor` (instructor).

**Cuando algo falla**
- Email ya registrado: se muestra "Este email ya tiene cuenta" con enlace a login; no se crea un segundo registro.
- Contraseña débil: el botón de envío permanece deshabilitado y se indica el requisito incumplido antes de llamar a la API.
- Enlace de verificación expirado: se ofrece el botón "Reenviar email", limitado a 3 envíos por hora y por cuenta.
- Usuario no verificado que intenta comprar: se bloquea el checkout y se muestra el aviso "Verifica tu email para comprar".

### Flujo 2: Un instructor crea y publica un curso

**Happy path**
1. En `/instructor/courses/new` el instructor introduce título (3–80 caracteres), descripción, categoría, precio (0 o entre 5 y 500 EUR) e imagen de portada; se crea el curso con `status = draft`.
2. Añade secciones y lecciones; cada lección es de tipo vídeo, texto o adjunto.
3. Sube vídeos a Supabase Storage mediante URL firmada de subida; la UI muestra el porcentaje de progreso y permite reanudar la subida tras un corte.
4. Marca hasta 2 lecciones como "vista previa gratuita".
5. Pulsa "Publicar": el sistema comprueba que existan título, descripción, precio, portada y al menos 1 lección con contenido subido.
6. Si la validación pasa, el curso cambia a `status = published` y aparece en el catálogo público en menos de 60 segundos.

**Cuando algo falla**
- Falta algún requisito de publicación: se muestra una lista de los elementos pendientes y el curso permanece en `draft`.
- Fichero de vídeo mayor de 2 GB o formato distinto de MP4/MOV/WebM: se rechaza antes de subir con el motivo concreto.
- Fallo de red durante la subida: la lección queda en estado `upload_failed` y se ofrece "Reintentar" sin perder el resto del temario.
- El instructor cierra el navegador: todos los campos ya guardados se conservan mediante autoguardado cada 10 segundos.
- Intento de publicar sin cuenta de cobros conectada y con precio > 0: se bloquea la publicación y se redirige al onboarding de pagos.

### Flujo 3: Un estudiante descubre y compra un curso

**Happy path**
1. El estudiante busca en `/courses` por texto, categoría, precio o valoración; los resultados se paginan de 20 en 20.
2. Abre la ficha del curso, ve temario, duración total, número de estudiantes, valoración media y reproduce una lección de vista previa.
3. Pulsa "Comprar"; se crea una sesión de pago de Stripe Checkout con el precio vigente en ese instante.
4. Tras el pago correcto, el webhook `checkout.session.completed` inserta la fila en `enrollments` y envía el email de confirmación con la factura.
5. El estudiante es redirigido a `/learn/{courseId}` con acceso completo al contenido.

**Cuando algo falla**
- Pago rechazado o cancelado: no se crea matrícula, el estudiante vuelve a la ficha del curso y ve "El pago no se completó" con opción de reintentar.
- Webhook retrasado: la página de éxito muestra "Confirmando tu pago…" y consulta el estado cada 3 segundos durante un máximo de 60 s; después indica que el acceso llegará por email.
- Curso ya comprado: el botón muestra "Ir al curso" en lugar de "Comprar" y el checkout devuelve error si se fuerza.
- Curso despublicado o eliminado mientras se pagaba: el pago se reembolsa automáticamente y se notifica al estudiante en menos de 24 h.
- Curso gratuito (precio 0): se omite Stripe y la matrícula se crea con un solo clic.

### Flujo 4: Consumo del curso y progreso

**Happy path**
1. El estudiante abre `/learn/{courseId}`; se carga la última lección vista o la primera si es su primer acceso.
2. El reproductor consume el vídeo por URL firmada válida 2 horas.
3. Cada 15 segundos se guarda el segundo de reproducción; una lección se marca completada al alcanzar el 90 % de su duración.
4. Al completar el 100 % de las lecciones se emite un certificado en PDF descargable con nombre, curso y fecha.

**Cuando algo falla**
- URL firmada expirada a mitad de la reproducción: el cliente la renueva de forma silenciosa y continúa en el mismo segundo.
- Sin conexión: el progreso pendiente se guarda en local y se sincroniza al reconectar, conservando el valor mayor.
- Acceso sin matrícula (URL directa): la respuesta es 403 y se redirige a la ficha del curso.
- Vídeo no disponible: se muestra "Contenido no disponible", se abre un aviso automático al instructor y se ofrece reportar el problema.

### Flujo 5: Reembolsos y cobros del instructor

**Happy path**
1. El estudiante solicita reembolso desde "Mis compras" dentro de los 14 días naturales tras la compra.
2. Si el progreso consumido es inferior al 30 %, el reembolso se aprueba automáticamente, se devuelve el importe vía Stripe y la matrícula pasa a `refunded` (acceso revocado de inmediato).
3. El instructor ve en `/instructor/earnings` las ventas netas y recibe el pago de los saldos disponibles según el calendario de Stripe Connect.

**Cuando algo falla**
- Solicitud fuera de los 14 días o con más del 30 % consumido: se rechaza indicando el motivo y se ofrece contactar con soporte.
- Fallo del reembolso en Stripe: el caso queda en `refund_pending`, se reintenta hasta 3 veces y se escala a soporte con registro visible para el estudiante.
- Cuenta de Stripe Connect incompleta: los importes quedan en "pendiente de configuración" y el instructor ve la lista de datos que le faltan.

## 5. Arquitectura

### Stack tecnológico

- **Frontend/SSR**: Next.js 14+ con App Router, TypeScript y React Server Components. El renderizado de páginas públicas de catálogo y ficha de curso se hace con SSG + ISR (revalidación máxima de 60 segundos); el área privada (`/dashboard`, `/learn`) se renderiza en servidor con datos por petición.
- **Backend**: Supabase (PostgreSQL 15, Auth, Storage, Realtime, Edge Functions). Toda la lógica de negocio que modifica datos se ejecuta en Server Actions de Next.js o en Edge Functions, nunca directamente desde el cliente con la clave `service_role`.
- **Estilos/UI**: Tailwind CSS + componentes accesibles (shadcn/ui). Todo componente interactivo expone `aria-label` o texto visible.
- **Pagos**: Stripe (Checkout + Connect Express para pagos a instructores) con webhooks recibidos en una Route Handler `/api/webhooks/stripe`.
- **Vídeo**: Mux (o Cloudflare Stream) para transcodificación y streaming HLS con URLs firmadas de duración máxima 6 horas. Supabase Storage se usa solo para recursos descargables (PDF, ZIP) y avatares.
- **Email transaccional**: Resend, disparado desde Edge Functions.
- **Hosting**: Vercel para la app Next.js; Supabase gestionado. Ambos con entornos `dev`, `staging` y `prod` aislados (proyectos Supabase separados).

### Componentes del sistema

- **App Web (Next.js)**: expone tres áreas de rutas con reglas de acceso verificables:
  - `/(public)`: landing, catálogo, ficha de curso, previsualización de lecciones marcadas `is_preview = true`. Accesible sin sesión.
  - `/(student)`: `/dashboard`, `/learn/[courseId]/[lessonId]`, `/purchases`. Requiere sesión activa; devuelve 302 a `/login` si no existe.
  - `/(instructor)`: `/studio` (CRUD de cursos, subida de vídeo, analíticas, payouts). Requiere sesión con rol `instructor` o `admin`; devuelve 403 en caso contrario.
- **Servicio de Autorización**: middleware de Next.js que valida el JWT de Supabase en cada petición a rutas privadas y refresca la cookie de sesión.
- **Servicio de Ingesta de Vídeo**: Edge Function que crea un *direct upload* en Mux, guarda el `asset_id` y actualiza `lessons.status` a `processing` → `ready` al recibir el webhook de Mux.
- **Servicio de Pagos**: Edge Function que crea sesiones de Stripe Checkout y, al recibir `checkout.session.completed`, inserta la fila en `enrollments` de forma idempotente (clave única sobre `stripe_session_id`).
- **Servicio de Progreso**: Server Action que registra segundos vistos por lección y marca `completed = true` cuando el visionado supera el 90 % de la duración.
- **Panel de Administración**: rutas `/admin` accesibles solo con rol `admin` para moderar cursos (`status = pending_review` → `published` | `rejected`).

### Modelo de datos (PostgreSQL)

- `profiles`: `id` (FK a `auth.users`), `full_name`, `avatar_url`, `role` (`student` | `instructor` | `admin`, por defecto `student`), `bio`, `stripe_account_id`.
- `courses`: `id`, `instructor_id`, `slug` (único), `title`, `subtitle`, `description_md`, `price_cents`, `currency`, `thumbnail_url`, `status` (`draft` | `pending_review` | `published` | `rejected`), `published_at`.
- `sections`: `id`, `course_id`, `title`, `position` (único por curso).
- `lessons`: `id`, `section_id`, `title`, `type` (`video` | `text` | `resource`), `mux_asset_id`, `mux_playback_id`, `duration_seconds`, `is_preview`, `position`, `status`.
- `enrollments`: `id`, `course_id`, `student_id`, `stripe_session_id` (único), `amount_paid_cents`, `created_at`. Restricción única `(course_id, student_id)`.
- `lesson_progress`: `id`, `enrollment_id`, `lesson_id`, `seconds_watched`, `completed`, `updated_at`. Restricción única `(enrollment_id, lesson_id)`.
- `reviews`: `id`, `course_id`, `student_id`, `rating` (entero 1–5), `comment`, único por `(course_id, student_id)` y solo insertable si existe `enrollment`.
- `payouts`: `id`, `instructor_id`, `period_start`, `period_end`, `gross_cents`, `platform_fee_cents`, `net_cents`, `status`.
- Vista materializada `course_stats` (media de rating, nº de estudiantes, minutos totales) refrescada cada 15 minutos.

### Autenticación y autorización

- **Autenticación**: Supabase Auth con email + contraseña (verificación de email obligatoria antes del primer acceso al dashboard), magic link y OAuth con Google y GitHub. Sesión persistida en cookies `httpOnly`, `secure` y `sameSite=lax`; access token de 1 hora y refresh token rotatorio de 30 días.
- **Roles**: el rol se almacena en `profiles.role` y se replica en el `app_metadata` del JWT mediante un trigger; el middleware nunca confía en un rol enviado por el cliente.
- **Row Level Security**: RLS activado en todas las tablas sin excepción. Políticas verificables:
  - `courses`: `SELECT` público solo si `status = 'published'`; `INSERT/UPDATE/DELETE` solo si `instructor_id = auth.uid()`.
  - `lessons`: `SELECT` permitido si `is_preview = true` o si existe una fila en `enrollments` para `auth.uid()` y el curso, o si el usuario es el instructor propietario.
  - `enrollments`: `SELECT` solo del propio estudiante o del instructor del curso; `INSERT` bloqueado para el rol `authenticated` (solo vía `service_role` desde el webhook de pagos).
  - `lesson_progress`: lectura y escritura solo del estudiante dueño del `enrollment`.
- **Reproducción segura**: cada solicitud de reproducción genera un token JWT firmado de Mux válido 6 horas, emitido únicamente tras verificar en servidor la existencia de la matrícula.
- **Webhooks**: toda petición entrante de Stripe y Mux se rechaza con 400 si la firma HMAC no valida; los eventos ya procesados se descartan por `event_id` almacenado en tabla `webhook_events`.

## 6. Requisitos no funcionales

### Rendimiento
- El LCP de las páginas públicas (catálogo, landing de curso) debe ser ≤ 2,5 s en conexión 4G simulada (Lighthouse móvil, percentil 75).
- El catálogo con 10.000 cursos debe responder a búsquedas y filtros en ≤ 400 ms (p95) usando índices de PostgreSQL (`pg_trgm` o full-text search) y paginación por cursor de 24 ítems.
- El reproductor de vídeo debe iniciar la reproducción en ≤ 3 s (p95) sirviendo HLS con calidad adaptativa desde CDN.
- Las Server Actions y rutas API de Next.js deben responder en ≤ 500 ms (p95), excluyendo subidas de archivos.
- Las páginas de catálogo y landing de curso deben usar ISR con revalidación ≤ 60 s; el área de "Mis cursos" y el panel de instructor se renderizan siempre con datos frescos por usuario.

### Seguridad y privacidad
- Todas las tablas de Supabase deben tener Row Level Security activada; un estudiante solo puede leer lecciones de cursos en los que exista una fila de `enrollments` con su `user_id`.
- Un instructor solo puede crear, editar o borrar cursos, módulos y lecciones cuyo `instructor_id` coincida con su `auth.uid()`.
- Los vídeos y adjuntos se almacenan en buckets privados de Supabase Storage y solo se sirven mediante URLs firmadas con caducidad ≤ 15 minutos, generadas en servidor tras verificar la matrícula.
- La `service_role` key de Supabase nunca se expone al cliente: solo se usa en código de servidor (Server Actions, route handlers, webhooks).
- Los pagos se procesan con Stripe Checkout; la plataforma no almacena datos de tarjeta y valida la firma de cada webhook antes de crear la matrícula.
- Los webhooks de pago son idempotentes: reprocesar el mismo `event.id` no genera matrículas ni ingresos duplicados.
- El rol de un usuario se determina siempre en servidor a partir de la tabla `profiles`; ocultar elementos de UI no se acepta como control de acceso.
- Rate limiting: máximo 5 intentos de login por email cada 15 minutos y 100 peticiones por minuto por IP en rutas API.
- Cumplimiento RGPD: un usuario puede solicitar la exportación de sus datos y su borrado; el borrado se completa en ≤ 30 días conservando solo los registros fiscales obligatorios.

### Escalabilidad y disponibilidad
- La arquitectura debe soportar 50.000 usuarios registrados, 5.000 cursos y 500 usuarios concurrentes viendo vídeo sin cambios de diseño.
- Disponibilidad mensual objetivo del 99,5 % para el catálogo y el visor de lecciones.
- Copias de seguridad diarias automáticas de la base de datos con retención de 30 días y restauración verificada al menos una vez por trimestre (point-in-time recovery).
- El almacenamiento y la entrega de vídeo se realizan mediante un proveedor externo (Mux, Cloudflare Stream o similar) para que el ancho de banda no dependa del servidor de aplicación.
- Las tareas pesadas (transcodificación, envío de emails, generación de certificados) se ejecutan de forma asíncrona vía webhooks o colas, sin bloquear la respuesta HTTP.

### Idioma e internacionalización
- La interfaz se entrega en español (es-ES) en la v1, con todos los textos externalizados en archivos de traducción para permitir añadir inglés sin tocar componentes.
- Los precios se muestran en euros con formato local (`1.299,00 €`) y las fechas en formato `dd/mm/aaaa`; las marcas de tiempo se guardan en UTC (`timestamptz`).

### Accesibilidad y calidad
- Las pantallas clave (registro, catálogo, checkout, visor de lecciones) deben cumplir WCAG 2.1 nivel AA: navegación completa por teclado, contraste ≥ 4,5:1 y etiquetas ARIA en el reproductor.
- Todo vídeo publicado debe admitir subtítulos (.vtt); publicar un curso sin subtítulos en al menos una lección muestra un aviso al instructor.
- Cobertura de tests ≥ 70 % en la lógica de negocio (matrículas, cálculo de ingresos, permisos) y suite E2E que cubra el flujo compra → acceso a lección.
- Todo despliegue a producción debe pasar CI (lint, tipos, tests) en verde; ningún error de TypeScript se ignora con `any` sin comentario justificativo.

### Observabilidad
- Los errores de cliente y servidor se registran en una herramienta de monitorización (Sentry o equivalente) con trazabilidad por `user_id` anonimizado.
- Se registran eventos de negocio auditables: creación de curso, publicación, compra, reembolso y cambio de rol, con actor, fecha y recurso afectado.
