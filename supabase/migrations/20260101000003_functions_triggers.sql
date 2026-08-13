-- ---------------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.courses
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.lessons
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- handle_new_user: crea la fila en profiles al registrarse (SPEC #3 Módulo 1)
-- El rol elegido en /signup llega en raw_user_meta_data.role.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name',
    coalesce(new.raw_user_meta_data ->> 'role', 'student')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- sync_profile_role_to_jwt: replica profiles.role en auth.users.raw_app_meta_data
-- para que el middleware confíe en el JWT sin volver a consultar la tabla
-- (SPEC #5 Autenticación y autorización: "el rol ... se replica en el
-- app_metadata del JWT mediante un trigger").
-- ---------------------------------------------------------------------------
create or replace function public.sync_profile_role_to_jwt()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  update auth.users
  set raw_app_meta_data =
    coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', new.role)
  where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_profile_role_change on public.profiles;
create trigger on_profile_role_change
  after insert or update of role on public.profiles
  for each row execute function public.sync_profile_role_to_jwt();

-- ---------------------------------------------------------------------------
-- slugify + generación de slug único para cursos (SPEC #3 Módulo 2)
-- ---------------------------------------------------------------------------
create or replace function public.slugify(value text)
returns text
language sql
immutable
as $$
  select trim(both '-' from
    regexp_replace(
      lower(unaccent(coalesce(value, ''))),
      '[^a-z0-9]+', '-', 'g'
    )
  );
$$;

create or replace function public.set_course_slug()
returns trigger
language plpgsql
as $$
declare
  base_slug text;
  candidate text;
  suffix integer := 1;
begin
  if new.slug is not null and new.slug <> '' then
    return new;
  end if;

  base_slug := public.slugify(new.title);
  candidate := base_slug;

  while exists (
    select 1 from public.courses
    where slug = candidate and id <> new.id
  ) loop
    suffix := suffix + 1;
    candidate := base_slug || '-' || suffix;
  end loop;

  new.slug := candidate;
  return new;
end;
$$;

drop trigger if exists before_course_insert_slug on public.courses;
create trigger before_course_insert_slug
  before insert on public.courses
  for each row execute function public.set_course_slug();

-- ---------------------------------------------------------------------------
-- refresh_course_stats: refresco de la vista materializada (invocado por cron
-- cada 15 min, SPEC #5, o manualmente tras eventos relevantes)
-- ---------------------------------------------------------------------------
create or replace function public.refresh_course_stats()
returns void
language sql
security definer set search_path = public
as $$
  refresh materialized view concurrently public.course_stats;
$$;
