CREATE TABLE public.mission_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  contact text NOT NULL,
  modules text[] NOT NULL DEFAULT '{}',
  brief text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  conversation_summary text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mission_leads_created_at_idx ON public.mission_leads (created_at DESC);
GRANT ALL ON public.mission_leads TO service_role;
ALTER TABLE public.mission_leads ENABLE ROW LEVEL SECURITY;