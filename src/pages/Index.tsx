import { useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import SearchForm, { SearchParams } from "@/components/SearchForm";
import ResultsTable, { Creator } from "@/components/ResultsTable";
import { supabase } from "@/integrations/supabase/client";

const WEBHOOK_URL = "https://use12.app.n8n.cloud/webhook-test/d283a85e-7554-474a-82d3-e4bc9e3b917e";

const Index = () => {
  const [results, setResults] = useState<Creator[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const handleSearch = async (params: SearchParams) => {
    setIsLoading(true);
    setResults([]);

    try {
      // Save to search_history
      const { error: dbError } = await supabase.from("search_history").insert({
        platform: params.platform,
        country: params.country,
        language: params.language,
        min_followers: params.min_followers,
        max_followers: params.max_followers,
        min_videos: params.min_videos,
        gender: params.gender,
        keyword: params.keyword,
      });

      if (dbError) {
        console.error("DB error:", dbError);
        toast.error("Failed to save search history.");
      }

      // Call n8n webhook
      const res = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });

      if (!res.ok) throw new Error(`Webhook returned ${res.status}`);

      const data = await res.json();
      const creators: Creator[] = Array.isArray(data) ? data : [];
      setResults(creators);

      if (creators.length > 0) {
        toast.success(`Found ${creators.length} creator${creators.length !== 1 ? "s" : ""}!`);
      } else {
        toast.info("No creators found. Try adjusting your filters.");
      }
    } catch (err: any) {
      console.error(err);
      toast.error("Error connecting to webhook. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/40 backdrop-blur-md sticky top-0 z-50">
        <div className="container max-w-7xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10 glow-primary">
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold gradient-text">CreatorScope</h1>
            <p className="text-xs text-muted-foreground">UGC Creator Discovery</p>
          </div>
        </div>
      </header>

      <main className="container max-w-7xl mx-auto px-4 py-8 space-y-8">
        {/* Hero text */}
        <div className="text-center max-w-2xl mx-auto space-y-2 mb-2">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-foreground tracking-tight">
            Find the Perfect <span className="gradient-text">UGC Creators</span>
          </h2>
          <p className="text-muted-foreground">
            Search across TikTok & Instagram to discover creators that match your brand.
          </p>
        </div>

        <SearchForm onSubmit={handleSearch} isLoading={isLoading} />

        {/* Loading skeleton */}
        {isLoading && (
          <div className="glass-card rounded-xl p-8 space-y-4 animate-pulse">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-12 bg-secondary/60 rounded-lg" />
            ))}
          </div>
        )}

        <ResultsTable results={results} />
      </main>
    </div>
  );
};

export default Index;
