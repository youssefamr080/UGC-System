import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import {
    FolderKanban,
    Search,
    Users,
    MessageSquareMore,
    ArrowLeft,
    Settings,
    Loader2,
    Trash2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import type { Tables } from "@/integrations/supabase/types";
import SearchForm, { SearchParams } from "@/components/SearchForm";
import CreatorGrid from "@/components/CreatorGrid";
import OutreachPanel from "@/components/OutreachPanel";

type Campaign = Tables<"campaigns">;
type Creator = Tables<"creators">;

const WEBHOOK_URL = import.meta.env.DEV
    ? "/api/webhook"
    : (import.meta.env.VITE_WEBHOOK_URL || "http://localhost:5678/webhook-test/d283a85e-7554-474a-82d3-e4bc9e3b917e");

const CampaignDetail = () => {
    const { id } = useParams<{ id: string }>();
    const [campaign, setCampaign] = useState<Campaign | null>(null);
    const [creators, setCreators] = useState<Creator[]>([]);
    const [loading, setLoading] = useState(true);
    const [searching, setSearching] = useState(false);
    const [activeTab, setActiveTab] = useState("creators");
    const [selectedCreators, setSelectedCreators] = useState<Set<string>>(new Set());

    useEffect(() => {
        if (id) loadCampaign();
    }, [id]);

    const loadCampaign = async () => {
        try {
            const [campRes, creatorsRes] = await Promise.all([
                supabase.from("campaigns").select("*").eq("id", id!).single(),
                supabase
                    .from("creators")
                    .select("*")
                    .eq("campaign_id", id!)
                    .order("created_at", { ascending: false }),
            ]);

            if (campRes.error) throw campRes.error;
            setCampaign(campRes.data);
            setCreators(creatorsRes.data || []);
        } catch (err) {
            console.error("Load error:", err);
            toast.error("Failed to load campaign");
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = async (params: SearchParams) => {
        if (!id) return;
        setSearching(true);

        try {
            // Save search history
            await supabase.from("search_history").insert({
                ...params,
                campaign_id: id,
            });

            // Call n8n webhook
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
                // Check for creators array inside response
                if (data.creators && Array.isArray(data.creators)) {
                    rawItems = data.creators;
                } else {
                    const arrayKey = Object.keys(data).find((key) =>
                        Array.isArray((data as any)[key])
                    );
                    if (arrayKey) {
                        rawItems = (data as any)[arrayKey];
                    } else {
                        const values = Object.values(data);
                        const looksLikeCreators = values.every(
                            (v) =>
                                v &&
                                typeof v === "object" &&
                                ((v as any).name || (v as any).profile_url || (v as any).json)
                        );
                        if (looksLikeCreators && values.length > 0) {
                            rawItems = values;
                        } else {
                            rawItems = [data];
                        }
                    }
                }
            }

            // Map and save to Supabase
            const newCreators = rawItems
                .map((item: any) => {
                    const source = item?.json ? item.json : item;
                    if (!source || (!source.name && !source.profile_url)) return null;
                    return {
                        campaign_id: id!,
                        name: source.name || "Unknown Creator",
                        profile_url: source.profile_url || "#",
                        follower_count: typeof source.follower_count === "number"
                            ? source.follower_count
                            : parseInt(String(source.follower_count || "0").replace(/[^0-9]/g, "")) || 0,
                        videos_count: typeof source.videos_count === "number"
                            ? source.videos_count
                            : parseInt(String(source.videos_count || source.videos_cout || "0").replace(/[^0-9]/g, "")) || 0,
                        contact_info: source.contact_info || null,
                        country: source.country || params.country,
                        language: source.language || params.language,
                        gender: source.gender || params.gender,
                        niche: source.niche || params.keyword || null,
                        platform: params.platform,
                        status: "discovered" as const,
                    };
                })
                .filter((c): c is NonNullable<typeof c> => c !== null);

            if (newCreators.length > 0) {
                const { error } = await supabase.from("creators").insert(newCreators);
                if (error) throw error;
                toast.success(`Found and saved ${newCreators.length} creator${newCreators.length !== 1 ? "s" : ""}!`);
                loadCampaign(); // Refresh
                setActiveTab("creators"); // Switch to creators tab
            } else {
                toast.info("No creators found. Try adjusting your filters.");
            }
        } catch (err: any) {
            console.error("Search error:", err);
            let message = "Error connecting to webhook.";
            if (err.message?.includes("404")) {
                message = "Webhook not found (404). Make sure n8n workflow is active.";
            } else if (err.name === "TypeError" && err.message === "Failed to fetch") {
                message = "Connection blocked (CORS). Check n8n webhook settings.";
            }
            toast.error(message, { duration: 6000 });
        } finally {
            setSearching(false);
        }
    };

    const handleStatusChange = async (status: Campaign["status"]) => {
        if (!campaign) return;
        const { error } = await supabase
            .from("campaigns")
            .update({ status })
            .eq("id", campaign.id);

        if (error) {
            toast.error("Failed to update status");
        } else {
            setCampaign({ ...campaign, status });
            toast.success(`Campaign marked as ${status}`);
        }
    };

    const handleDeleteCreators = async (ids: string[]) => {
        const { error } = await supabase.from("creators").delete().in("id", ids);
        if (error) {
            toast.error("Failed to delete creators");
        } else {
            toast.success(`Deleted ${ids.length} creator${ids.length > 1 ? "s" : ""}`);
            setSelectedCreators(new Set());
            loadCampaign();
        }
    };

    const handleUpdateCreatorStatus = async (ids: string[], status: Creator["status"]) => {
        const { error } = await supabase.from("creators").update({ status }).in("id", ids);
        if (error) {
            toast.error("Failed to update status");
        } else {
            toast.success(`Updated ${ids.length} creator${ids.length > 1 ? "s" : ""} to "${status}"`);
            setSelectedCreators(new Set());
            loadCampaign();
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    if (!campaign) {
        return (
            <div className="p-8 text-center space-y-4">
                <p className="text-muted-foreground">Campaign not found</p>
                <Link to="/campaigns">
                    <Button variant="outline" className="gap-2">
                        <ArrowLeft className="w-4 h-4" /> Back to Campaigns
                    </Button>
                </Link>
            </div>
        );
    }

    const statusColor: Record<string, string> = {
        active: "status-discovered",
        paused: "status-selected",
        completed: "status-replied",
        archived: "status-rejected",
    };

    const statusCounts = {
        discovered: creators.filter((c) => c.status === "discovered").length,
        selected: creators.filter((c) => c.status === "selected").length,
        contacted: creators.filter((c) => c.status === "contacted").length,
        replied: creators.filter((c) => c.status === "replied").length,
    };

    return (
        <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col gap-4">
                <Link
                    to="/campaigns"
                    className="text-sm text-muted-foreground hover:text-primary transition-colors flex items-center gap-1 w-fit"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Campaigns
                </Link>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-xl bg-primary/10 glow-primary">
                            <FolderKanban className="w-6 h-6 text-primary" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-foreground">{campaign.name}</h1>
                            {campaign.description && (
                                <p className="text-sm text-muted-foreground mt-0.5">{campaign.description}</p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <Select value={campaign.status} onValueChange={(v) => handleStatusChange(v as Campaign["status"])}>
                            <SelectTrigger className="w-[140px]">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="paused">Paused</SelectItem>
                                <SelectItem value="completed">Completed</SelectItem>
                                <SelectItem value="archived">Archived</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
            </div>

            {/* Mini Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { label: "Discovered", count: statusCounts.discovered, cls: "status-discovered" },
                    { label: "Selected", count: statusCounts.selected, cls: "status-selected" },
                    { label: "Contacted", count: statusCounts.contacted, cls: "status-contacted" },
                    { label: "Replied", count: statusCounts.replied, cls: "status-replied" },
                ].map((s) => (
                    <div key={s.label} className="glass-card rounded-lg p-3 flex items-center gap-3">
                        <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${s.cls}`}>{s.count}</span>
                        <span className="text-xs text-muted-foreground">{s.label}</span>
                    </div>
                ))}
            </div>

            {/* Tabs */}
            <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="bg-secondary/50 border border-border/50">
                    <TabsTrigger value="creators" className="gap-2">
                        <Users className="w-4 h-4" /> Creators
                        {creators.length > 0 && (
                            <Badge variant="secondary" className="ml-1 text-[10px] px-1.5 py-0">
                                {creators.length}
                            </Badge>
                        )}
                    </TabsTrigger>
                    <TabsTrigger value="search" className="gap-2">
                        <Search className="w-4 h-4" /> Search
                    </TabsTrigger>
                    <TabsTrigger value="outreach" className="gap-2">
                        <MessageSquareMore className="w-4 h-4" /> Outreach
                    </TabsTrigger>
                </TabsList>

                <TabsContent value="creators" className="mt-6">
                    <CreatorGrid
                        creators={creators}
                        selectedIds={selectedCreators}
                        onSelectionChange={setSelectedCreators}
                        onDelete={handleDeleteCreators}
                        onStatusChange={handleUpdateCreatorStatus}
                        onMoveToOutreach={(ids) => {
                            handleUpdateCreatorStatus(ids, "selected");
                            setActiveTab("outreach");
                        }}
                    />
                </TabsContent>

                <TabsContent value="search" className="mt-6 space-y-6">
                    <div className="glass-card rounded-xl p-5 mb-4">
                        <p className="text-sm text-muted-foreground">
                            Search for creators matching your campaign criteria. Results will be automatically saved to this campaign.
                        </p>
                    </div>
                    <SearchForm onSubmit={handleSearch} isLoading={searching} />
                </TabsContent>

                <TabsContent value="outreach" className="mt-6">
                    <OutreachPanel
                        campaignId={campaign.id}
                        campaignName={campaign.name}
                        creators={creators.filter((c) => c.status === "selected" || c.status === "contacted")}
                        onRefresh={loadCampaign}
                    />
                </TabsContent>
            </Tabs>
        </div>
    );
};

export default CampaignDetail;
