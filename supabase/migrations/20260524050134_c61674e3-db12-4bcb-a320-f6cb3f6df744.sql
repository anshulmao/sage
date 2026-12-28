
ALTER TABLE public.patient_profiles
  ADD COLUMN IF NOT EXISTS height_cm numeric,
  ADD COLUMN IF NOT EXISTS weight_kg numeric,
  ADD COLUMN IF NOT EXISTS baseline_systolic integer,
  ADD COLUMN IF NOT EXISTS baseline_diastolic integer,
  ADD COLUMN IF NOT EXISTS baseline_glucose numeric,
  ADD COLUMN IF NOT EXISTS blood_type text;

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  kind text NOT NULL,
  title text NOT NULL,
  body text,
  severity text NOT NULL DEFAULT 'info',
  action_route text,
  action_label text,
  related_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own select" ON public.notifications FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own insert" ON public.notifications FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own update" ON public.notifications FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own delete" ON public.notifications FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS notifications_user_created_idx
  ON public.notifications (user_id, created_at DESC);
