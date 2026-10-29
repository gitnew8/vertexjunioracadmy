CREATE TABLE IF NOT EXISTS public.school_announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  kind text NOT NULL DEFAULT 'notice' CHECK (kind IN ('notice', 'festival_banner')),
  audience text NOT NULL DEFAULT 'all' CHECK (audience IN ('all', 'class')),
  student_class text,
  banner_color text NOT NULL DEFAULT 'indigo',
  starts_at timestamptz,
  ends_at timestamptz,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT school_announcements_class_target CHECK (
    (audience = 'all') OR (audience = 'class' AND student_class IS NOT NULL AND length(trim(student_class)) > 0)
  )
);

CREATE INDEX IF NOT EXISTS idx_school_announcements_live
  ON public.school_announcements (is_published, starts_at, ends_at);

ALTER TABLE public.school_announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read school announcements" ON public.school_announcements;
CREATE POLICY "Public can read school announcements"
  ON public.school_announcements FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin UI can insert school announcements" ON public.school_announcements;
CREATE POLICY "Admin UI can insert school announcements"
  ON public.school_announcements FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Admin UI can update school announcements" ON public.school_announcements;
CREATE POLICY "Admin UI can update school announcements"
  ON public.school_announcements FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Admin UI can delete school announcements" ON public.school_announcements;
CREATE POLICY "Admin UI can delete school announcements"
  ON public.school_announcements FOR DELETE USING (true);

CREATE OR REPLACE FUNCTION public.touch_school_announcement_updated_at()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_school_announcements_touch ON public.school_announcements;
CREATE TRIGGER trg_school_announcements_touch
BEFORE UPDATE ON public.school_announcements
FOR EACH ROW EXECUTE FUNCTION public.touch_school_announcement_updated_at();
