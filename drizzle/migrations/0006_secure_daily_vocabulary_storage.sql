DROP POLICY IF EXISTS "Public read daily_vocabulary" ON public.daily_vocabulary;
DROP POLICY IF EXISTS "Public insert daily_vocabulary" ON public.daily_vocabulary;
DROP POLICY IF EXISTS "Public manage student_word_progress" ON public.student_word_progress;
REVOKE ALL ON TABLE public.daily_vocabulary FROM anon, authenticated;
REVOKE ALL ON TABLE public.student_word_progress FROM anon, authenticated;
GRANT ALL ON TABLE public.daily_vocabulary TO service_role;
GRANT ALL ON TABLE public.student_word_progress TO service_role;