-- ---------------------------------------------------------------------------
-- Helper functions used across policies (SPEC #5 Row Level Security)
-- ---------------------------------------------------------------------------
-- security definer: esta función se llama desde dentro de policies de
-- `profiles` (via is_admin/is_instructor). Sin security definer, su propio
-- select a profiles reactiva la RLS de profiles, que vuelve a llamar a esta
-- función -> recursión infinita ("stack depth limit exceeded").
create or replace function public.current_role()
returns text
language sql
stable
security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_instructor()
returns boolean
language sql
stable
as $$
  select coalesce(public.current_role() in ('instructor', 'admin'), false);
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
as $$
  select coalesce(public.current_role() = 'admin', false);
$$;

create or replace function public.owns_course(p_course_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from public.courses
    where id = p_course_id and instructor_id = auth.uid()
  );
$$;

create or replace function public.is_enrolled(p_course_id uuid)
returns boolean
language sql
stable
as $$
  select exists (
    select 1 from public.enrollments
    where course_id = p_course_id and student_id = auth.uid() and status = 'active'
  );
$$;

-- Public, column-limited view of instructor/student identities. Client code
-- must query this instead of `profiles` to render names/avatars in the
-- catalog, since `profiles` itself only exposes a user's own row (see below).
create or replace view public.public_profiles
  with (security_invoker = false) as
  select id, full_name, avatar_url, bio, role from public.profiles;

grant select on public.public_profiles to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere (SPEC #5: "RLS activado en todas las tablas sin
-- excepción")
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.courses enable row level security;
alter table public.sections enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_materials enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.lesson_notes enable row level security;
alter table public.reviews enable row level security;
alter table public.lesson_questions enable row level security;
alter table public.lesson_answers enable row level security;
alter table public.reports enable row level security;
alter table public.coupons enable row level security;
alter table public.payouts enable row level security;
alter table public.webhook_events enable row level security;
alter table public.audit_log enable row level security;

-- ---------------------------------------------------------------------------
-- profiles: cada usuario solo ve/edita su propia fila; datos públicos van por
-- la vista public_profiles de arriba.
-- ---------------------------------------------------------------------------
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- INSERT lo hace el trigger handle_new_user (security definer); no se
-- concede INSERT a `authenticated`.

-- ---------------------------------------------------------------------------
-- categories: lista cerrada, lectura pública, sin escritura desde cliente.
-- ---------------------------------------------------------------------------
create policy "categories_select_all" on public.categories
  for select using (true);

-- ---------------------------------------------------------------------------
-- courses
-- ---------------------------------------------------------------------------
create policy "courses_select_published_or_own" on public.courses
  for select using (
    status = 'published' or instructor_id = auth.uid() or public.is_admin()
  );

create policy "courses_insert_own" on public.courses
  for insert with check (instructor_id = auth.uid() and public.is_instructor());

create policy "courses_update_own" on public.courses
  for update using (instructor_id = auth.uid() or public.is_admin())
  with check (instructor_id = auth.uid() or public.is_admin());

create policy "courses_delete_own" on public.courses
  for delete using (instructor_id = auth.uid());

-- ---------------------------------------------------------------------------
-- sections (heredan visibilidad/propiedad del curso)
-- ---------------------------------------------------------------------------
create policy "sections_select" on public.sections
  for select using (
    exists (
      select 1 from public.courses c
      where c.id = sections.course_id
        and (c.status = 'published' or c.instructor_id = auth.uid() or public.is_admin())
    )
  );

create policy "sections_write_own" on public.sections
  for all using (public.owns_course(course_id)) with check (public.owns_course(course_id));

-- ---------------------------------------------------------------------------
-- lessons: preview pública, o alumno inscrito, o instructor propietario.
-- ---------------------------------------------------------------------------
create policy "lessons_select" on public.lessons
  for select using (
    is_preview = true
    or exists (
      select 1 from public.sections s
      join public.courses c on c.id = s.course_id
      where s.id = lessons.section_id
        and (c.instructor_id = auth.uid() or public.is_admin() or public.is_enrolled(c.id))
    )
  );

create policy "lessons_write_own" on public.lessons
  for all using (
    exists (
      select 1 from public.sections s
      where s.id = lessons.section_id and public.owns_course(s.course_id)
    )
  ) with check (
    exists (
      select 1 from public.sections s
      where s.id = lessons.section_id and public.owns_course(s.course_id)
    )
  );

-- ---------------------------------------------------------------------------
-- lesson_materials / quiz_questions: misma visibilidad que la lección padre.
-- ---------------------------------------------------------------------------
create policy "lesson_materials_select" on public.lesson_materials
  for select using (
    exists (
      select 1 from public.lessons l where l.id = lesson_materials.lesson_id
    )
  );

create policy "lesson_materials_write_own" on public.lesson_materials
  for all using (
    exists (
      select 1 from public.lessons l
      join public.sections s on s.id = l.section_id
      where l.id = lesson_materials.lesson_id and public.owns_course(s.course_id)
    )
  ) with check (
    exists (
      select 1 from public.lessons l
      join public.sections s on s.id = l.section_id
      where l.id = lesson_materials.lesson_id and public.owns_course(s.course_id)
    )
  );

create policy "quiz_questions_select" on public.quiz_questions
  for select using (
    exists (select 1 from public.lessons l where l.id = quiz_questions.lesson_id)
  );

create policy "quiz_questions_write_own" on public.quiz_questions
  for all using (
    exists (
      select 1 from public.lessons l
      join public.sections s on s.id = l.section_id
      where l.id = quiz_questions.lesson_id and public.owns_course(s.course_id)
    )
  ) with check (
    exists (
      select 1 from public.lessons l
      join public.sections s on s.id = l.section_id
      where l.id = quiz_questions.lesson_id and public.owns_course(s.course_id)
    )
  );

-- ---------------------------------------------------------------------------
-- enrollments: lectura propia (alumno o instructor del curso); el INSERT
-- queda bloqueado para `authenticated` — solo `service_role` (Server Actions
-- / webhook de Stripe) puede crear matrículas (SPEC #5).
-- ---------------------------------------------------------------------------
create policy "enrollments_select_own" on public.enrollments
  for select using (
    student_id = auth.uid() or public.owns_course(course_id) or public.is_admin()
  );

-- Sin policy de INSERT/UPDATE/DELETE para `authenticated`: RLS deniega por
-- defecto. `service_role` ignora RLS y es el único camino de escritura.

-- ---------------------------------------------------------------------------
-- lesson_progress: solo el alumno dueño de la matrícula.
-- ---------------------------------------------------------------------------
create policy "lesson_progress_owner" on public.lesson_progress
  for all using (
    exists (
      select 1 from public.enrollments e
      where e.id = lesson_progress.enrollment_id and e.student_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.enrollments e
      where e.id = lesson_progress.enrollment_id and e.student_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- lesson_notes: solo el alumno dueño de la matrícula.
-- ---------------------------------------------------------------------------
create policy "lesson_notes_owner" on public.lesson_notes
  for all using (
    exists (
      select 1 from public.enrollments e
      where e.id = lesson_notes.enrollment_id and e.student_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.enrollments e
      where e.id = lesson_notes.enrollment_id and e.student_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------------
-- reviews: visibles si no están ocultas, o al propio autor / instructor del
-- curso. Solo se puede insertar/editar si existe matrícula activa.
-- ---------------------------------------------------------------------------
create policy "reviews_select" on public.reviews
  for select using (
    is_hidden = false or student_id = auth.uid() or public.owns_course(course_id) or public.is_admin()
  );

create policy "reviews_insert_enrolled" on public.reviews
  for insert with check (
    student_id = auth.uid() and public.is_enrolled(course_id)
  );

create policy "reviews_update_own" on public.reviews
  for update using (student_id = auth.uid())
  with check (student_id = auth.uid());

create policy "reviews_delete_admin" on public.reviews
  for delete using (public.is_admin());

-- ---------------------------------------------------------------------------
-- lesson_questions / lesson_answers
-- ---------------------------------------------------------------------------
create policy "lesson_questions_select" on public.lesson_questions
  for select using (
    is_hidden = false
    or student_id = auth.uid()
    or exists (
      select 1 from public.lessons l
      join public.sections s on s.id = l.section_id
      where l.id = lesson_questions.lesson_id and public.owns_course(s.course_id)
    )
    or public.is_admin()
  );

create policy "lesson_questions_insert_enrolled" on public.lesson_questions
  for insert with check (
    student_id = auth.uid()
    and exists (
      select 1 from public.lessons l
      join public.sections s on s.id = l.section_id
      where l.id = lesson_questions.lesson_id and public.is_enrolled(s.course_id)
    )
  );

create policy "lesson_questions_update_own" on public.lesson_questions
  for update using (student_id = auth.uid()) with check (student_id = auth.uid());

create policy "lesson_answers_select" on public.lesson_answers
  for select using (
    exists (
      select 1 from public.lesson_questions q where q.id = lesson_answers.question_id
    )
  );

create policy "lesson_answers_insert_instructor" on public.lesson_answers
  for insert with check (
    author_id = auth.uid()
    and exists (
      select 1 from public.lesson_questions q
      join public.lessons l on l.id = q.lesson_id
      join public.sections s on s.id = l.section_id
      where q.id = lesson_answers.question_id and public.owns_course(s.course_id)
    )
  );

-- ---------------------------------------------------------------------------
-- reports: cualquier usuario autenticado puede reportar; solo admin gestiona.
-- ---------------------------------------------------------------------------
create policy "reports_insert_own" on public.reports
  for insert with check (reported_by = auth.uid());

create policy "reports_select_admin" on public.reports
  for select using (reported_by = auth.uid() or public.is_admin());

create policy "reports_update_admin" on public.reports
  for update using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- coupons: gestión solo del instructor dueño del curso. La validación de un
-- código en checkout se hace en servidor con service_role, no por SELECT
-- directo del cliente.
-- ---------------------------------------------------------------------------
create policy "coupons_owner_all" on public.coupons
  for all using (public.owns_course(course_id)) with check (public.owns_course(course_id));

-- ---------------------------------------------------------------------------
-- payouts: solo el instructor dueño.
-- ---------------------------------------------------------------------------
create policy "payouts_select_own" on public.payouts
  for select using (instructor_id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------------
-- webhook_events / audit_log: sin policies para `authenticated` -> acceso
-- exclusivo de `service_role` (bypassa RLS) para procesos de servidor.
-- audit_log sí permite lectura a administradores.
-- ---------------------------------------------------------------------------
create policy "audit_log_select_admin" on public.audit_log
  for select using (public.is_admin());
