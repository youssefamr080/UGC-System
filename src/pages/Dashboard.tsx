import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
    Sparkles,
    FolderKanban,
    Users,
    MessageSquareMore,
    TrendingUp,
    Plus,
    ArrowRight,
    Search,
    Zap,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

interface DashboardStats {
    totalCampaigns: number;
    totalCreators: number;
    totalMessages: number;
    activeOps: number;
}

const Dashboard = () => {
    const [stats, setStats] = useState<DashboardStats>({
        totalCampaigns: 0,
        totalCreators: 0,
        totalMessages: 0,
        activeOps: 0,
    });
    const [recentCampaigns, setRecentCampaigns] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadDashboardData();
    }, []);

    const loadDashboardData = async () => {
        try {
            const [campaignsRes, creatorsRes, messagesRes] = await Promise.all([
                supabase.from("campaigns").select("*").order("created_at", { ascending: false }).limit(5),
                supabase.from("creators").select("id", { count: "exact", head: true }),
                supabase.from("outreach_messages").select("id", { count: "exact", head: true }),
            ]);

            const activeCampaigns = campaignsRes.data?.filter(c => c.status === "active") || [];

            setStats({
                totalCampaigns: campaignsRes.data?.length || 0,
                totalCreators: creatorsRes.count || 0,
                totalMessages: messagesRes.count || 0,
                activeOps: activeCampaigns.length,
            });

            setRecentCampaigns(campaignsRes.data || []);
        } catch (err) {
            console.error("Dashboard load error:", err);
        } finally {
            setLoading(false);
        }
    };

    const statCards = [
        {
            label: "Campaigns",
            value: stats.totalCampaigns,
            icon: FolderKanban,
            color: "text-primary",
            bg: "bg-primary/10",
        },
        {
            label: "Creators Found",
            value: stats.totalCreators,
            icon: Users,
            color: "text-emerald-400",
            bg: "bg-emerald-500/10",
        },
        {
            label: "Messages Sent",
            value: stats.totalMessages,
            icon: MessageSquareMore,
            color: "text-purple-400",
            bg: "bg-purple-500/10",
        },
        {
            label: "Active Campaigns",
            value: stats.activeOps,
            icon: TrendingUp,
            color: "text-amber-400",
            bg: "bg-amber-500/10",
        },
    ];

    const statusColor: Record<string, string> = {
        active: "status-discovered",
        paused: "status-selected",
        completed: "status-replied",
        archived: "status-rejected",
    };

    return (
        <div className="p-6 lg:p-8 space-y-8 max-w-7xl mx-auto">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-extrabold text-foreground tracking-tight flex items-center gap-3">
                        <Sparkles className="w-7 h-7 text-primary" />
                        Dashboard
                    </h1>
                    <p className="text-muted-foreground mt-1">
                        Your UGC campaign overview at a glance
                    </p>
                </div>
                <div className="flex gap-3">
                    <Link to="/search">
                        <Button variant="outline" className="gap-2">
                            <Search className="w-4 h-4" /> Quick Search
                        </Button>
                    </Link>
                    <Link to="/campaigns?create=true">
                        <Button className="gap-2 glow-primary">
                            <Plus className="w-4 h-4" /> New Campaign
                        </Button>
                    </Link>
                </div>
            </div>

            {/* Stat Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 stagger-in">
                {statCards.map((card) => (
                    <div
                        key={card.label}
                        className="glass-card-hover rounded-xl p-5 flex items-start gap-4"
                    >
                        <div className={`p-3 rounded-xl ${card.bg}`}>
                            <card.icon className={`w-5 h-5 ${card.color}`} />
                        </div>
                        <div>
                            <p className="text-2xl font-bold text-foreground">
                                {loading ? "—" : card.value.toLocaleString()}
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">{card.label}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* Quick Actions + Recent Campaigns */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Quick Actions */}
                <div className="glass-card rounded-xl p-6 space-y-4">
                    <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                        <Zap className="w-5 h-5 text-amber-400" /> Quick Actions
                    </h2>
                    <div className="space-y-2">
                        <Link
                            to="/campaigns?create=true"
                            className="flex items-center gap-3 p-3 rounded-lg bg-secondary/40 hover:bg-secondary/70 transition-colors group"
                        >
                            <div className="p-2 rounded-lg bg-primary/10">
                                <Plus className="w-4 h-4 text-primary" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-medium text-foreground">Create Campaign</p>
                                <p className="text-xs text-muted-foreground">Start a new creator outreach</p>
                            </div>
                            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                        </Link>
                        <Link
                            to="/search"
                            className="flex items-center gap-3 p-3 rounded-lg bg-secondary/40 hover:bg-secondary/70 transition-colors group"
                        >
                            <div className="p-2 rounded-lg bg-emerald-500/10">
                                <Search className="w-4 h-4 text-emerald-400" />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm font-medium text-foreground">Discover Creators</p>
                                <p className="text-xs text-muted-foreground">Search TikTok & Instagram</p>
                            </div>
                            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-emerald-400 transition-colors" />
                        </Link>
                    </div>
                </div>

                {/* Recent Campaigns */}
                <div className="lg:col-span-2 glass-card rounded-xl p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                            <FolderKanban className="w-5 h-5 text-primary" /> Recent Campaigns
                        </h2>
                        <Link to="/campaigns" className="text-xs text-primary hover:underline">
                            View all →
                        </Link>
                    </div>

                    {loading ? (
                        <div className="space-y-3">
                            {[...Array(3)].map((_, i) => (
                                <div key={i} className="h-14 bg-secondary/40 rounded-lg animate-pulse" />
                            ))}
                        </div>
                    ) : recentCampaigns.length === 0 ? (
                        <div className="text-center py-10 space-y-3">
                            <FolderKanban className="w-10 h-10 text-muted-foreground/30 mx-auto" />
                            <p className="text-sm text-muted-foreground">No campaigns yet</p>
                            <Link to="/campaigns?create=true">
                                <Button size="sm" className="gap-2">
                                    <Plus className="w-3.5 h-3.5" /> Create your first campaign
                                </Button>
                            </Link>
                        </div>
                    ) : (
                        <div className="space-y-2 stagger-in">
                            {recentCampaigns.map((campaign) => (
                                <Link
                                    key={campaign.id}
                                    to={`/campaigns/${campaign.id}`}
                                    className="flex items-center gap-4 p-3 rounded-lg hover:bg-secondary/40 transition-colors group"
                                >
                                    <div className="p-2 rounded-lg bg-primary/10">
                                        <FolderKanban className="w-4 h-4 text-primary" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-foreground truncate">
                                            {campaign.name}
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            {new Date(campaign.created_at).toLocaleDateString("en-US", {
                                                month: "short",
                                                day: "numeric",
                                                year: "numeric",
                                            })}
                                        </p>
                                    </div>
                                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${statusColor[campaign.status] || ""}`}>
                                        {campaign.status}
                                    </span>
                                    <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
