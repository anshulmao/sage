
ALTER TABLE public.patient_profiles ADD COLUMN IF NOT EXISTS sage_system_prompt text;
ALTER TABLE public.medications      ADD COLUMN IF NOT EXISTS duration_days int;
ALTER TABLE public.visits           ADD COLUMN IF NOT EXISTS condition_id uuid;

CREATE TABLE IF NOT EXISTS public.condition_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  condition_id uuid NOT NULL,
  occurred_at date NOT NULL,
  title text NOT NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.condition_milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own select" ON public.condition_milestones
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "own insert" ON public.condition_milestones
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own update" ON public.condition_milestones
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "own delete" ON public.condition_milestones
  FOR DELETE USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS idx_condition_milestones_user ON public.condition_milestones(user_id, condition_id);
CREATE INDEX IF NOT EXISTS idx_visits_condition ON public.visits(condition_id);
