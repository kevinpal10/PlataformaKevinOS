-- SPEC #5: "Supabase Storage se usa solo para recursos descargables (PDF,
-- ZIP) y avatares" + portadas de curso. Los vídeos van a Mux, no aquí.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('thumbnails', 'thumbnails', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
  ('lesson-materials', 'lesson-materials', false, 52428800, array['application/pdf', 'application/zip', 'application/x-zip-compressed'])
on conflict (id) do nothing;

-- avatars: cada usuario sube/edita solo dentro de una carpeta con su propio uid.
create policy "avatars_public_read" on storage.objects
  for select using (bucket_id = 'avatars');

create policy "avatars_owner_write" on storage.objects
  for insert with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars_owner_update" on storage.objects
  for update using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars_owner_delete" on storage.objects
  for delete using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- thumbnails: lectura pública; escritura solo del instructor dueño del curso
-- (carpeta = course_id, validado también en el Server Action antes de subir).
create policy "thumbnails_public_read" on storage.objects
  for select using (bucket_id = 'thumbnails');

create policy "thumbnails_owner_write" on storage.objects
  for insert with check (
    bucket_id = 'thumbnails'
    and public.owns_course(((storage.foldername(name))[1])::uuid)
  );

create policy "thumbnails_owner_update" on storage.objects
  for update using (
    bucket_id = 'thumbnails'
    and public.owns_course(((storage.foldername(name))[1])::uuid)
  );

-- lesson-materials: bucket privado; sin policies de select/insert directas
-- para `authenticated` -> todo acceso pasa por Server Actions con
-- `service_role` que generan URLs firmadas tras verificar la matrícula
-- (SPEC #6 Seguridad: "URLs firmadas con caducidad ≤ 15 minutos").
