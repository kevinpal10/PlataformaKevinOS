-- Fix: "permission denied for schema public" from PostgREST (anon/authenticated).
-- Safe to run anytime -- only grants, doesn't touch data or schema structure.

grant usage on schema public to postgres, anon, authenticated, service_role;

-- Grant on everything that already exists in public right now.
grant all on all tables in schema public to postgres, anon, authenticated, service_role;
grant all on all sequences in schema public to postgres, anon, authenticated, service_role;
grant all on all functions in schema public to postgres, anon, authenticated, service_role;

-- Make sure anything created from now on gets the same grants automatically.
alter default privileges in schema public
  grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to postgres, anon, authenticated, service_role;
alter default privileges in schema public
  grant all on functions to postgres, anon, authenticated, service_role;
