-- Add server-side publication schedule for tests.
alter table public.tests
  add column if not exists scheduled_publish_at timestamptz null;

create index if not exists tests_due_scheduled_publish_idx
  on public.tests (scheduled_publish_at)
  where status = 'draft' and scheduled_publish_at is not null;

-- Schedule the already-created Class 4 Fractions test for 12 Oct 2026, 8:00 PM IST.
update public.tests
set scheduled_publish_at = '2026-10-12T20:00:00+05:30'::timestamptz
where id = '55dea2b8-3fdf-4ab9-829a-99ffca959780'
  and status = 'draft';
