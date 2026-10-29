-- Public visitors and students may read published notices only.
-- All insert/update/delete operations remain restricted to trusted server-side code.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'school_announcements'
      AND policyname = 'Public can read published announcements'
  ) THEN
    CREATE POLICY "Public can read published announcements"
      ON public.school_announcements
      FOR SELECT
      TO anon, authenticated
      USING (is_published = true);
  END IF;
END
$$;
