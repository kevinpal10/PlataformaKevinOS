-- ============================================================================
-- FULL RESET of the remote database's app-owned objects.
--
-- DESTRUCTIVE: this deletes every table, view, function and row created by
-- the migrations, plus the storage buckets/policies from 005_storage.sql.
-- Only run this against a project you're OK wiping (confirmed: test data).
--
-- It does NOT touch auth.users or Supabase-managed schemas (auth, storage
-- internals, graphql_public, etc.) beyond removing the buckets/policies this
-- app created.
--
-- Usage: run this once, then re-apply the migrations in order (either
-- `supabase db push` if the project is linked, or paste each file from
-- supabase/migrations/ into the SQL editor in filename order, 001 -> 009).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Storage: drop policies + buckets created by 20260101000005_storage.sql
--    (storage.objects/buckets live outside `public`, so dropping the public
--    schema below won't remove these).
-- ---------------------------------------------------------------------------
drop policy if exists "avatars_public_read" on storage.objects;
drop policy if exists "avatars_owner_write" on storage.objects;
drop policy if exists "avatars_owner_update" on storage.objects;
drop policy if exists "avatars_owner_delete" on storage.objects;
drop policy if exists "thumbnails_public_read" on storage.objects;
drop policy if exists "thumbnails_owner_write" on storage.objects;
drop policy if exists "thumbnails_owner_update" on storage.objects;

delete from storage.objects
where bucket_id in ('avatars', 'thumbnails', 'lesson-materials');

delete from storage.buckets
where id in ('avatars', 'thumbnails', 'lesson-materials');

-- ---------------------------------------------------------------------------
-- 2. Drop and recreate the public schema (removes every table, view,
--    function, type, trigger, index, and policy the migrations created).
-- ---------------------------------------------------------------------------
drop schema public cascade;
create schema public;

-- ---------------------------------------------------------------------------
-- 3. Restore the default Supabase grants on the fresh public schema, so
--    PostgREST (anon/authenticated) and the dashboard keep working once the
--    migrations recreate tables. RLS policies (re-applied by 004_rls.sql)
--    still restrict row-level access on top of these grants.
-- ---------------------------------------------------------------------------
grant usage on schema public to postgres, anon, authenticated, service_role;

alter default privileges in schema public
  grant all on tables to postgres, anon, authenticated, service_role;
alter default privileges in schema public
  grant all on sequences to postgres, anon, authenticated, service_role;
alter default privileges in schema public
  grant all on functions to postgres, anon, authenticated, service_role;

-- Belt-and-suspenders: also grant on whatever already exists right now.
-- Harmless no-op immediately after the schema recreate (nothing exists yet),
-- but makes this script safe to re-run later too, e.g. after migrations
-- have already created tables (see fix_public_grants.sql for that case
-- standalone, without the destructive drop/recreate above).
grant all on all tables in schema public to postgres, anon, authenticated, service_role;
grant all on all sequences in schema public to postgres, anon, authenticated, service_role;
grant all on all functions in schema public to postgres, anon, authenticated, service_role;
