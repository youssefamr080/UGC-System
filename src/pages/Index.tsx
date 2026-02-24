import { useState } from "react";
import { Sparkles } from "lucide-react";
import { toast } from "sonner";
import SearchForm, { SearchParams } from "@/components/SearchForm";
import ResultsTable, { Creator } from "@/components/ResultsTable";
import { supabase } from "@/integrations/supabase/client";

// In dev mode, use the Vite proxy to bypass CORS. In production, use the env variable or direct URL.
const WEBHOOK_URL = import.meta.env.DEV
  ? "/api/webhook"
  : (import.meta.env.VITE_WEBHOOK_URL || "https://use12.app.n8n.cloud/webhook-test/d283a85e-7554-474a-82d3-e4bc9e3b917e");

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
      console.log("Raw webhook response:", data);
      
      let rawItems: any[] = [];
      if (Array.isArray(data)) {
        rawItems = data;
      } else if (data && typeof data === 'object') {
        console.log("Response keys:", Object.keys(data));
        
        // 1. Check for an explicit array property (already doing, but being more thorough)
        const arrayKey = Object.keys(data).find(key => Array.isArray((data as any)[key]));
        if (arrayKey) {
          rawItems = (data as any)[arrayKey];
          console.log(`Found array in property: ${arrayKey}`);
        } else {
          // 2. Check if the object IS a collection of items (e.g., { "0": {...}, "1": {...} })
          // If most values look like creators, treat it as an array
          const values = Object.values(data);
          const looksLikeCreators = values.every(v => v && typeof v === 'object' && ((v as any).name || (v as any).profile_url || (v as any).json));
          
          if (looksLikeCreators && values.length > 0) {
            rawItems = values;
            console.log("Treating object values as items array");
          } else {
            // 3. Fallback to single object
            rawItems = [data];
          }
        }
      }
      
      console.log(`Found ${rawItems.length} raw items to process`);

      // Map fields, handling both direct objects and items wrapped in { json: ... }
      const creators: Creator[] = rawItems
        .map((item: any) => {
          const source = (item && item.json) ? item.json : item;
          if (!source || (!source.name && !source.profile_url)) return null;

          return {
            name: source.name || "Unknown Creator",
            profile_url: source.profile_url || "#",
            follower_count: source.follower_count || 0,
            videos_count: source.videos_count || source.videos_cout || 0,
            contact_info: source.contact_info || "No contact info",
            country: source.country || "Unknown",
            language: source.language || "Unknown",
            gender: source.gender || "Unknown",
            niche: source.niche || "General",
          } as Creator;
        })
        .filter((c): c is Creator => c !== null);
      
      console.log(`Successfully mapped ${creators.length} creators`);
      setResults(creators);

      if (creators.length > 0) {
        toast.success(`Found ${creators.length} creator${creators.length !== 1 ? "s" : ""}!`);
      } else {
        toast.info("No creators found. Try adjusting your filters.");
      }
    } catch (err: any) {
      console.error("Webhook error:", err);
      
      let message = "Error connecting to webhook.";
      if (err.message?.includes("Webhook returned 404")) {
        message = "Webhook not found (404). If using a test URL, click 'Execute Workflow' in n8n first. Otherwise, check your URL.";
      } else if (err.message?.includes("Webhook returned")) {
        message = `Webhook Error: ${err.message}`;
      } else if (err.name === "TypeError" && err.message === "Failed to fetch") {
        message = "Connection blocked (CORS). Enable 'Access-Control-Allow-Origin: *' in your n8n Webhook node options.";
      } else if (err instanceof SyntaxError) {
        message = "Invalid response from webhook. Ensure n8n is sending a valid JSON array or object.";
      }
      
      toast.error(message, {
        duration: 6000,
      });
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
