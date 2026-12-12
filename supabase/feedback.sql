-- Feedback table for the site's Feedback page.
-- Run once in Supabase: SQL Editor > New query > paste > Run.
--
-- Only the site's server touches this table, using the secret key (which bypasses RLS).
-- RLS is on with no policies, so the public publishable/anon key can't read or write it.

create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null default 'other' check (kind in ('idea', 'bug', 'content', 'other')),
  message text not null check (char_length(message) between 3 and 2000),
  email text check (email is null or char_length(email) <= 200)
);

alter table public.feedback enable row level security;

-- Belt and braces: make sure the public roles hold no table privileges either.
revoke all on table public.feedback from anon, authenticated;
