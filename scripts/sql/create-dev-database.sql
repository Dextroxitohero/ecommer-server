-- One-time local setup. Run as a PostgreSQL superuser, e.g.:
--   psql -h 127.0.0.1 -U postgres -f scripts/sql/create-dev-database.sql
-- Creates a dedicated development role with minimal privileges and a database it owns.
-- The password is a local-only example; change it here and in .env if you prefer.

CREATE ROLE catalog_dev
  LOGIN
  PASSWORD 'local_dev_only'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;

CREATE DATABASE catalog_dev
  OWNER catalog_dev
  ENCODING 'UTF8'
  TEMPLATE template0;

-- No other privileges are granted. As the database owner (PostgreSQL 15+: public schema
-- owned by pg_database_owner), catalog_dev can create the catalog tables via migrations.
