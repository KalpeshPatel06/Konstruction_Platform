-- ============================================================================
-- Konstruction Platform — CRITICAL SECURITY FIX
-- ============================================================================
-- Bug: the inventory_status view was created without `security_invoker`, so
-- it executed with the VIEW OWNER's privileges (typically the `postgres`
-- role in Supabase, which has BYPASSRLS) instead of the querying user's
-- privileges. Because of this, Row Level Security on the underlying
-- `products` table was silently skipped whenever anyone queried this view —
-- every user could see every other user's inventory and product data
-- through the Inventory page.
--
-- Fix: set security_invoker = true on the view. This makes Postgres run the
-- view's query as the calling user (whatever role/JWT made the request), so
-- the RLS policy on `products` (auth.uid() = user_id) is enforced exactly as
-- it already is for direct table queries.
--
-- Run this once, immediately, in the Supabase SQL Editor on your existing
-- project. It is safe to run multiple times.
-- ============================================================================

alter view public.inventory_status set (security_invoker = true);

-- Sanity check: this should return only the current session's own rows once
-- run from application code (authenticated as a real user). Running it here
-- as postgres will still show everything, since postgres itself bypasses
-- RLS — that's expected and not a sign the fix failed.