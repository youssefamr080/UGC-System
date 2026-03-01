import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
    FolderKanban,
    Plus,
    ArrowRight,
    Search,
    Calendar,
    Users,
    Loader2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import type { Tables } from "@/integrations/supabase/types";

type Campaign = Tables<"campaigns">;

const Campaigns = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const [campaigns, setCampaigns] = useState<Campaign[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");
    const [showCreate, setShowCreate] = useState(searchParams.get("create") === "true");
    const [creating, setCreating] = useState(false);
    const [newName, setNewName] = useState("");
    const [newDesc, setNewDesc] = useState("");
    const [campaignStats, setCampaignStats] = useState<Record<string, { creators: number; messages: number }>>({});

    useEffect(() => {
        loadCampaigns();
    }, []);

    useEffect(() => {
        if (searchParams.get("create") === "true") {
            setShowCreate(true);
            setSearchParams({}, { replace: true });
        }
    }, [searchParams]);

    const loadCampaigns = async () => {
        try {
            const { data, error } = await supabase
                .from("campaigns")
                .select("*")
                .order("created_at", { ascending: false });

            if (error) throw error;
            setCampaigns(data || []);

            // Load stats for each campaign
            if (data && data.length > 0) {
                const statsMap: Record<string, { creators: number; messages: number }> = {};
                for (const c of data) {
                    const [creatorsRes, msgsRes] = await Promise.all([
                        supabase.from("creators").select("id", { count: "exact", head: true }).eq("campaign_id", c.id),
                        supabase.from("outreach_messages").select("id", { count: "exact", head: true }).eq("campaign_id", c.id),
                    ]);
                    statsMap[c.id] = {
                        creators: creatorsRes.count || 0,
                        messages: msgsRes.count || 0,
                    };
                }
                setCampaignStats(statsMap);
            }
        } catch (err) {
            console.error("Error loading campaigns:", err);
            toast.error("Failed to load campaigns");
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async () => {
        if (!newName.trim()) {
            toast.error("Campaign name is required");
            return;
        }
        setCreating(true);
        try {
            const { error } = await supabase.from("campaigns").insert({
                name: newName.trim(),
                description: newDesc.trim() || null,
            });
            if (error) throw error;
            toast.success("Campaign created!");
            setShowCreate(false);
            setNewName("");
            setNewDesc("");
            loadCampaigns();
        } catch (err) {
            console.error("Create error:", err);
            toast.error("Failed to create campaign");
        } finally {
            setCreating(false);
        }
    };

    const filtered = campaigns.filter(
        (c) =>
            c.name.toLowerCase().includes(search.toLowerCase()) ||
            c.description?.toLowerCase().includes(search.toLowerCase())
    );

    const statusColor: Record<string, string> = {
        active: "status-discovered",
        paused: "status-selected",
        completed: "status-replied",
        archived: "status-rejected",
    };

    return (
        <div className="p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-3">
                        <FolderKanban className="w-7 h-7 text-primary" />
                        Campaigns
                    </h1>
                    <p className="text-muted-foreground mt-1">
                        Manage your UGC creator outreach campaigns
                    </p>
                </div>
                <Button onClick={() => setShowCreate(true)} className="gap-2 glow-primary">
                    <Plus className="w-4 h-4" /> New Campaign
                </Button>
            </div>

            {/* Search */}
            <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                    placeholder="Search campaigns…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 bg-secondary border-border"
                />
            </div>

            {/* Campaign Grid */}
            {loading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(6)].map((_, i) => (
                        <div key={i} className="h-48 glass-card rounded-xl animate-pulse" />
                    ))}
                </div>
            ) : filtered.length === 0 ? (
                <div className="text-center py-20 space-y-4">
                    <FolderKanban className="w-16 h-16 text-muted-foreground/20 mx-auto" />
                    <h3 className="text-lg font-semibold text-foreground">
                        {search ? "No campaigns match your search" : "No campaigns yet"}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                        {search ? "Try a different search term" : "Create your first campaign to get started"}
                    </p>
                    {!search && (
                        <Button onClick={() => setShowCreate(true)} className="gap-2 mt-2">
                            <Plus className="w-4 h-4" /> Create Campaign
                        </Button>
                    )}
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 stagger-in">
                    {filtered.map((campaign) => {
                        const stats = campaignStats[campaign.id] || { creators: 0, messages: 0 };
                        return (
                            <Link
                                key={campaign.id}
                                to={`/campaigns/${campaign.id}`}
                                className="glass-card-hover rounded-xl p-5 flex flex-col gap-4 group"
                            >
                                <div className="flex items-start justify-between">
                                    <div className="p-2.5 rounded-xl bg-primary/10">
                                        <FolderKanban className="w-5 h-5 text-primary" />
                                    </div>
                                    <span
                                        className={`text-[10px] px-2.5 py-1 rounded-full border font-semibold uppercase tracking-wider ${statusColor[campaign.status] || ""}`}
                                    >
                                        {campaign.status}
                                    </span>
                                </div>

                                <div className="flex-1">
                                    <h3 className="font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                                        {campaign.name}
                                    </h3>
                                    {campaign.description && (
                                        <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                                            {campaign.description}
                                        </p>
                                    )}
                                </div>

                                <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border/30 pt-3">
                                    <div className="flex items-center gap-4">
                                        <span className="flex items-center gap-1">
                                            <Users className="w-3.5 h-3.5" /> {stats.creators}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {new Date(campaign.created_at).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                            })}
                                        </span>
                                    </div>
                                    <ArrowRight className="w-4 h-4 group-hover:text-primary transition-colors" />
                                </div>
                            </Link>
                        );
                    })}
                </div>
            )}

            {/* Create Dialog */}
            <Dialog open={showCreate} onOpenChange={setShowCreate}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Create New Campaign</DialogTitle>
                        <DialogDescription>
                            Set up a new UGC creator outreach campaign
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-2">
                        <div className="space-y-2">
                            <Label>Campaign Name *</Label>
                            <Input
                                placeholder="e.g. Summer Fitness 2026"
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Description</Label>
                            <Textarea
                                placeholder="Brief description of the campaign goals…"
                                value={newDesc}
                                onChange={(e) => setNewDesc(e.target.value)}
                                rows={3}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowCreate(false)}>
                            Cancel
                        </Button>
                        <Button onClick={handleCreate} disabled={creating} className="gap-2">
                            {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                            Create Campaign
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default Campaigns;
