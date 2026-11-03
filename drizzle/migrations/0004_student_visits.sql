CREATE TABLE public.student_visits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid,
  login_number text,
  student_name text NOT NULL,
  student_class text,
  roll_number text,
  page text,
  visited_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX student_visits_last_seen_idx ON public.student_visits (last_seen_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_visits TO anon, authenticated;
GRANT ALL ON public.student_visits TO service_role;
ALTER TABLE public.student_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read visits" ON public.student_visits FOR SELECT USING (true);
CREATE POLICY "insert visits" ON public.student_visits FOR INSERT WITH CHECK (student_name <> '');
CREATE POLICY "update visits" ON public.student_visits FOR UPDATE USING (last_seen_at > now() - interval '1 day') WITH CHECK (true);
CREATE POLICY "delete visits" ON public.student_visits FOR DELETE USING (true);