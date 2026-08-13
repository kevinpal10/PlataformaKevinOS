-- SPEC.md #5 Modelo de datos (PostgreSQL)

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  role text not null default 'student' check (role in ('student', 'instructor', 'admin')),
  bio text check (char_length(bio) <= 500),
  stripe_account_id text,
  notification_prefs jsonb not null default '{
    "purchase_confirmation": true,
    "new_enrollment": true,
    "new_review": true,
    "new_question": true,
    "new_lesson": true
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Extends auth.users with app-level profile, role and preferences (SPEC #3 Módulo 1).';

-- ---------------------------------------------------------------------------
-- categories (lista cerrada, SPEC #3 Módulo 2)
-- ---------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null
);

-- ---------------------------------------------------------------------------
-- courses
-- ---------------------------------------------------------------------------
create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.profiles (id) on delete cascade,
  slug text not null unique,
  title text not null check (char_length(title) between 5 and 80),
  subtitle text check (char_length(subtitle) <= 160),
  description_md text,
  category_id uuid references public.categories (id),
  level text check (level in ('beginner', 'intermediate', 'advanced')),
  price_cents integer not null default 0 check (price_cents >= 0 and price_cents <= 99900),
  currency text not null default 'EUR',
  thumbnail_url text,
  thumbnail_width integer,
  thumbnail_height integer,
  status text not null default 'draft'
    check (status in ('draft', 'pending_review', 'published', 'rejected', 'archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists courses_status_idx on public.courses (status);
create index if not exists courses_instructor_idx on public.courses (instructor_id);
create index if not exists courses_category_idx on public.courses (category_id);
create index if not exists courses_title_trgm_idx on public.courses using gin (title gin_trgm_ops);
create index if not exists courses_description_trgm_idx on public.courses using gin (description_md gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- sections
-- ---------------------------------------------------------------------------
create table if not exists public.sections (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null,
  position integer not null,
  created_at timestamptz not null default now(),
  unique (course_id, position)
);

-- ---------------------------------------------------------------------------
-- lessons
-- ---------------------------------------------------------------------------
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  section_id uuid not null references public.sections (id) on delete cascade,
  title text not null,
  type text not null check (type in ('video', 'text', 'resource', 'quiz')),
  content_md text,
  mux_asset_id text,
  mux_playback_id text,
  duration_seconds integer not null default 0,
  is_preview boolean not null default false,
  passing_score integer not null default 70 check (passing_score between 1 and 100),
  position integer not null,
  status text not null default 'draft'
    check (status in ('draft', 'processing', 'ready', 'upload_failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (section_id, position)
);

create index if not exists lessons_section_idx on public.lessons (section_id);

-- ---------------------------------------------------------------------------
-- lesson_materials (adjuntos descargables, máx 10 por lección aplicado en server action)
-- ---------------------------------------------------------------------------
create table if not exists public.lesson_materials (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  file_name text not null,
  file_url text not null,
  file_size_bytes bigint not null check (file_size_bytes <= 52428800),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- quiz_questions (para lecciones type = 'quiz')
-- ---------------------------------------------------------------------------
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  question text not null,
  options jsonb not null,
  correct_option integer not null,
  position integer not null default 0
);

-- ---------------------------------------------------------------------------
-- enrollments
-- ---------------------------------------------------------------------------
create table if not exists public.enrollments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  stripe_session_id text unique,
  amount_paid_cents integer not null default 0,
  status text not null default 'active' check (status in ('active', 'refunded', 'refund_pending')),
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (course_id, student_id)
);

create index if not exists enrollments_student_idx on public.enrollments (student_id);
create index if not exists enrollments_course_idx on public.enrollments (course_id);

-- ---------------------------------------------------------------------------
-- lesson_progress
-- ---------------------------------------------------------------------------
create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  seconds_watched integer not null default 0,
  last_position_seconds integer not null default 0,
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (enrollment_id, lesson_id)
);

create index if not exists lesson_progress_enrollment_idx on public.lesson_progress (enrollment_id);

-- ---------------------------------------------------------------------------
-- lesson_notes (notas con timestamp del estudiante)
-- ---------------------------------------------------------------------------
create table if not exists public.lesson_notes (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  timestamp_seconds integer not null default 0,
  body text not null check (char_length(body) <= 2000),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- reviews
-- ---------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, student_id)
);

create index if not exists reviews_course_idx on public.reviews (course_id);

-- ---------------------------------------------------------------------------
-- questions & answers (preguntas por lección)
-- ---------------------------------------------------------------------------
create table if not exists public.lesson_questions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) <= 2000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.lesson_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.lesson_questions (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) <= 2000),
  is_instructor boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- reports (moderación, SPEC Módulo 7 y Panel de Administración)
-- ---------------------------------------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('review', 'question')),
  target_id uuid not null,
  reported_by uuid not null references public.profiles (id),
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

-- ---------------------------------------------------------------------------
-- coupons
-- ---------------------------------------------------------------------------
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  code text not null,
  percent_off integer not null check (percent_off between 1 and 100),
  expires_at timestamptz,
  max_redemptions integer,
  times_redeemed integer not null default 0,
  created_at timestamptz not null default now(),
  unique (course_id, code)
);

-- ---------------------------------------------------------------------------
-- payouts
-- ---------------------------------------------------------------------------
create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.profiles (id) on delete cascade,
  period_start date not null,
  period_end date not null,
  gross_cents integer not null default 0,
  platform_fee_cents integer not null default 0,
  net_cents integer not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'pending_configuration', 'paid')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- webhook_events (idempotencia Stripe / Mux)
-- ---------------------------------------------------------------------------
create table if not exists public.webhook_events (
  id text primary key, -- event.id del proveedor
  provider text not null check (provider in ('stripe', 'mux')),
  processed_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- audit_log (eventos de negocio auditables, SPEC #6 Observabilidad)
-- ---------------------------------------------------------------------------
create table if not exists public.audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id),
  action text not null,
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- course_stats materialized view (rating medio, nº estudiantes, minutos totales)
-- ---------------------------------------------------------------------------
create materialized view if not exists public.course_stats as
select
  c.id as course_id,
  coalesce(avg(r.rating) filter (where r.is_hidden = false), 0)::numeric(3, 2) as avg_rating,
  count(distinct r.id) filter (where r.is_hidden = false) as reviews_count,
  count(distinct e.id) filter (where e.status = 'active') as students_count,
  coalesce(sum(l.duration_seconds), 0) / 60 as total_minutes
from public.courses c
left join public.enrollments e on e.course_id = c.id
left join public.reviews r on r.course_id = c.id
left join public.sections s on s.course_id = c.id
left join public.lessons l on l.section_id = s.id and l.type = 'video'
group by c.id;

create unique index if not exists course_stats_course_id_idx on public.course_stats (course_id);
