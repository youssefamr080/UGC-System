-- =============================================
-- CreatorScope Full System Upgrade Migration
-- =============================================

-- 1. Campaigns table
CREATE TABLE public.campaigns (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'paused', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous full access to campaigns"
  ON public.campaigns FOR ALL USING (true) WITH CHECK (true);

-- 2. Creators table (persistent search results)
CREATE TABLE public.creators (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  profile_url TEXT NOT NULL,
  follower_count INTEGER DEFAULT 0,
  videos_count INTEGER DEFAULT 0,
  contact_info TEXT,
  country TEXT,
  language TEXT,
  gender TEXT,
  niche TEXT,
  platform TEXT,
  status TEXT NOT NULL DEFAULT 'discovered'
    CHECK (status IN ('discovered', 'selected', 'contacted', 'replied', 'rejected', 'converted')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.creators ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous full access to creators"
  ON public.creators FOR ALL USING (true) WITH CHECK (true);

-- 3. Outreach messages table
CREATE TABLE public.outreach_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  creator_id UUID NOT NULL REFERENCES public.creators(id) ON DELETE CASCADE,
  campaign_id UUID NOT NULL REFERENCES public.campaigns(id) ON DELETE CASCADE,
  message_text TEXT NOT NULL,
  client_notes TEXT,
  outreach_channel TEXT DEFAULT 'email'
    CHECK (outreach_channel IN ('email', 'instagram_dm', 'tiktok_dm', 'whatsapp', 'other')),
  ai_model_used TEXT,
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'approved', 'sent', 'failed', 'replied')),
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.outreach_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous full access to outreach_messages"
  ON public.outreach_messages FOR ALL USING (true) WITH CHECK (true);

-- 4. Link search_history to campaigns
ALTER TABLE public.search_history
  ADD COLUMN campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL;

-- 5. Auto-update updated_at on campaigns
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_campaigns_updated_at
  BEFORE UPDATE ON public.campaigns
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
