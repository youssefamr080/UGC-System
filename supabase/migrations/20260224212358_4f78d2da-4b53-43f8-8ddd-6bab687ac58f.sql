
CREATE TABLE public.search_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  platform TEXT NOT NULL,
  country TEXT NOT NULL,
  language TEXT NOT NULL,
  min_followers INTEGER NOT NULL DEFAULT 0,
  max_followers INTEGER NOT NULL DEFAULT 1000000,
  min_videos INTEGER NOT NULL DEFAULT 0,
  gender TEXT NOT NULL DEFAULT 'Any',
  keyword TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.search_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous inserts to search_history"
ON public.search_history
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow anonymous reads of search_history"
ON public.search_history
FOR SELECT
USING (true);
