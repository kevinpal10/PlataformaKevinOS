-- Lista cerrada de categorías (SPEC #3 Módulo 2: "categoría (de una lista cerrada)")
insert into public.categories (slug, name) values
  ('desarrollo-web', 'Desarrollo web'),
  ('ciencia-datos', 'Ciencia de datos'),
  ('diseno', 'Diseño'),
  ('marketing', 'Marketing'),
  ('negocios', 'Negocios'),
  ('fotografia-video', 'Fotografía y vídeo'),
  ('productividad', 'Productividad personal'),
  ('musica', 'Música')
on conflict (slug) do nothing;
