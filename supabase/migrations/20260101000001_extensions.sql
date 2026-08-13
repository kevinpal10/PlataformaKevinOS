-- Extensions required by the platform
create extension if not exists "pgcrypto";       -- gen_random_uuid()
create extension if not exists "pg_trgm";        -- fuzzy search on title/description
create extension if not exists "unaccent";       -- slugify() strips accents
