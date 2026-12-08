-- 1. Class-wise Daily Vocabulary Table
CREATE TABLE IF NOT EXISTS public.daily_vocabulary (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_class TEXT NOT NULL,
  assigned_date DATE NOT NULL,
  words JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_class_date UNIQUE (student_class, assigned_date)
);

-- 2. Student Word Learning Progress Table
CREATE TABLE IF NOT EXISTS public.student_word_progress (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  login_number TEXT NOT NULL,
  student_class TEXT NOT NULL,
  assigned_date DATE NOT NULL,
  learned_words JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_student_date UNIQUE (login_number, assigned_date)
);

-- Indexes for fast query
CREATE INDEX IF NOT EXISTS idx_vocab_class_date ON public.daily_vocabulary (student_class, assigned_date);
CREATE INDEX IF NOT EXISTS idx_vocab_progress ON public.student_word_progress (login_number, assigned_date);

-- Enable RLS
ALTER TABLE public.daily_vocabulary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_word_progress ENABLE ROW LEVEL SECURITY;

-- Permissive policies for school portal
DO $$ BEGIN
  DROP POLICY IF EXISTS "Public read daily_vocabulary" ON public.daily_vocabulary;
  DROP POLICY IF EXISTS "Public insert daily_vocabulary" ON public.daily_vocabulary;
  DROP POLICY IF EXISTS "Public manage student_word_progress" ON public.student_word_progress;
EXCEPTION WHEN others THEN NULL; END $$;

CREATE POLICY "Public read daily_vocabulary" ON public.daily_vocabulary FOR SELECT USING (true);
CREATE POLICY "Public insert daily_vocabulary" ON public.daily_vocabulary FOR INSERT WITH CHECK (true);
CREATE POLICY "Public manage student_word_progress" ON public.student_word_progress FOR ALL USING (true) WITH CHECK (true);

GRANT ALL ON public.daily_vocabulary TO anon, authenticated;
GRANT ALL ON public.student_word_progress TO anon, authenticated;
