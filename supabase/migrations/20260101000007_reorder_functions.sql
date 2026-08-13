-- RPCs para reordenar secciones/lecciones por arrastrar y soltar sin violar
-- la restricción unique(*, position) a mitad de la actualización (SPEC #3
-- Módulo 3: "el nuevo orden persiste tras recargar la página").
-- Estrategia: primero se desplazan las posiciones a valores negativos únicos
-- y luego a su posición final, todo en una única llamada (transacción
-- implícita de la función).

create or replace function public.reorder_sections(p_course_id uuid, p_ordered_ids uuid[])
returns void
language plpgsql
security invoker
as $$
begin
  if not public.owns_course(p_course_id) then
    raise exception 'No tienes permiso sobre este curso';
  end if;

  update public.sections s
  set position = -1 * (idx.ord)
  from unnest(p_ordered_ids) with ordinality as idx(id, ord)
  where s.id = idx.id and s.course_id = p_course_id;

  update public.sections s
  set position = idx.ord
  from unnest(p_ordered_ids) with ordinality as idx(id, ord)
  where s.id = idx.id and s.course_id = p_course_id;
end;
$$;

create or replace function public.reorder_lessons(p_section_id uuid, p_ordered_ids uuid[])
returns void
language plpgsql
security invoker
as $$
declare
  v_course_id uuid;
begin
  select course_id into v_course_id from public.sections where id = p_section_id;
  if v_course_id is null or not public.owns_course(v_course_id) then
    raise exception 'No tienes permiso sobre esta sección';
  end if;

  update public.lessons l
  set position = -1 * (idx.ord)
  from unnest(p_ordered_ids) with ordinality as idx(id, ord)
  where l.id = idx.id and l.section_id = p_section_id;

  update public.lessons l
  set position = idx.ord
  from unnest(p_ordered_ids) with ordinality as idx(id, ord)
  where l.id = idx.id and l.section_id = p_section_id;
end;
$$;
