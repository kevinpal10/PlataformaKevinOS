-- Fix: public.courses was created on the remote project before category_id
-- existed in 20260101000002_tables.sql. `create table if not exists` is a
-- no-op when the table already exists, so that column (and its index) never
-- got applied remotely, breaking public.course_catalog (20260101000008).
-- This migration is non-destructive and safe to run against a live project.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null
);

alter table public.courses
  add column if not exists category_id uuid references public.categories (id);

create index if not exists courses_category_idx on public.courses (category_id);
