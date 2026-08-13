-- Rate limiting simple basado en tabla (SPEC #6: 5 intentos de login por
-- email cada 15 min; 3 reenvíos de verificación por hora). Solo se escribe
-- desde Server Actions con `service_role`, por lo que no expone policies a
-- `authenticated`.
create table if not exists public.auth_rate_limits (
  id uuid primary key default gen_random_uuid(),
  key text not null,
  action text not null,
  created_at timestamptz not null default now()
);

create index if not exists auth_rate_limits_lookup_idx
  on public.auth_rate_limits (key, action, created_at desc);

alter table public.auth_rate_limits enable row level security;
-- Sin policies: solo `service_role` (bypassa RLS) puede leer/escribir.
