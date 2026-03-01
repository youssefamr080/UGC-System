import { useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { toast } from "sonner";
import SearchForm, { SearchParams } from "@/components/SearchForm";
import ResultsTable, { Creator } from "@/components/ResultsTable";

const WEBHOOK_URL = import.meta.env.DEV
    ? "/api/webhook"
    : (import.meta.env.VITE_WEBHOOK_URL || "http://localhost:5678/webhook-test/d283a85e-7554-474a-82d3-e4bc9e3b917e");

const QuickSearch = () => {
    const [results, setResults] = useState<Creator[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    const handleSearch = async (params: SearchParams) => {
        setIsLoading(true);
        setResults([]);

        try {
            const res = await fetch(WEBHOOK_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action: "search", ...params }),
            });

            if (!res.ok) throw new Error(`Webhook returned ${res.status}`);
            const data = await res.json();

            let rawItems: any[] = [];
            if (Array.isArray(data)) {
                rawItems = data;
            } else if (data && typeof data === "object") {
                if (data.creators && Array.isArray(data.creators)) {
                    rawItems = data.creators;
                } else {
                    const arrayKey = Object.keys(data).find((key) => Array.isArray((data as any)[key]));
                    if (arrayKey) rawItems = (data as any)[arrayKey];
                    else {
                        const values = Object.values(data);
                        const looksLikeCreators = values.every(
                            (v) => v && typeof v === "object" && ((v as any).name || (v as any).profile_url || (v as any).json)
                        );
                        rawItems = looksLikeCreators && values.length > 0 ? values : [data];
                    }
                }
            }

            const creators: Creator[] = rawItems
                .map((item: any) => {
                    const source = item?.json ? item.json : item;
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

            setResults(creators);
            if (creators.length > 0) {
                toast.success(`Found ${creators.length} creator${creators.length !== 1 ? "s" : ""}!`);
            } else {
                toast.info("No creators found. Try adjusting your filters.");
            }
        } catch (err: any) {
            console.error("Webhook error:", err);
            let message = "Error connecting to webhook.";
            if (err.message?.includes("404")) {
                message = "Webhook not found. Make sure n8n workflow is active.";
            } else if (err.name === "TypeError" && err.message === "Failed to fetch") {
                message = "Connection blocked (CORS). Check n8n webhook settings.";
            }
            toast.error(message, { duration: 6000 });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
            <div>
                <h1 className="text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-3">
                    <Search className="w-7 h-7 text-primary" />
                    Quick Search
                </h1>
                <p className="text-muted-foreground mt-1">
                    Search for UGC creators without creating a campaign. Results are not saved.
                </p>
            </div>

            <SearchForm onSubmit={handleSearch} isLoading={isLoading} />

            {isLoading && (
                <div className="glass-card rounded-xl p-8 space-y-4 animate-pulse">
                    {[...Array(4)].map((_, i) => (
                        <div key={i} className="h-12 bg-secondary/60 rounded-lg" />
                    ))}
                </div>
            )}

            <ResultsTable results={results} />
        </div>
    );
};

export default QuickSearch;
