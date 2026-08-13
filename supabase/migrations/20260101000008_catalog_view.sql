-- Vista pública de catálogo (SPEC #3 Módulo 4). Se define con
-- security_invoker = false (por defecto) para poder unir profiles/courses
-- sin que la RLS de esas tablas oculte columnas necesarias; el propio WHERE
-- ya restringe a cursos `published` y solo expone columnas no sensibles.
create or replace view public.course_catalog as
select
  c.id,
  c.slug,
  c.title,
  c.subtitle,
  c.thumbnail_url,
  c.price_cents,
  c.currency,
  c.level,
  c.category_id,
  cat.name as category_name,
  cat.slug as category_slug,
  c.instructor_id,
  p.full_name as instructor_name,
  p.avatar_url as instructor_avatar_url,
  c.published_at,
  coalesce(cs.avg_rating, 0) as avg_rating,
  coalesce(cs.reviews_count, 0) as reviews_count,
  coalesce(cs.students_count, 0) as students_count,
  coalesce(cs.total_minutes, 0) as total_minutes
from public.courses c
join public.categories cat on cat.id = c.category_id
join public.profiles p on p.id = c.instructor_id
left join public.course_stats cs on cs.course_id = c.id
where c.status = 'published';

grant select on public.course_catalog to anon, authenticated;

-- Currículo público (solo metadatos, sin contenido ni asset de vídeo): la
-- ficha de curso debe mostrar el temario completo aunque el visitante no
-- esté inscrito (SPEC #3 Módulo 4 "currículo completo y lecciones de vista
-- previa"), mientras que la RLS de `lessons` oculta el resto de columnas a
-- quien no tiene matrícula.
create or replace view public.course_curriculum as
select
  s.course_id,
  s.id as section_id,
  s.title as section_title,
  s.position as section_position,
  l.id as lesson_id,
  l.title as lesson_title,
  l.type as lesson_type,
  l.duration_seconds,
  l.is_preview,
  l.position as lesson_position
from public.sections s
join public.lessons l on l.section_id = s.id
join public.courses c on c.id = s.course_id
where c.status = 'published';

grant select on public.course_curriculum to anon, authenticated;
