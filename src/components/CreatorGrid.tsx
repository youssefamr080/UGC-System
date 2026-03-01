import { useState } from "react";
import {
    Users,
    ExternalLink,
    Mail,
    Globe,
    Tag,
    Check,
    Trash2,
    MessageSquareMore,
    ChevronDown,
    LayoutGrid,
    LayoutList,
    CheckSquare,
    Square,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
    DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import type { Tables } from "@/integrations/supabase/types";
import { cn } from "@/lib/utils";

type Creator = Tables<"creators">;

interface CreatorGridProps {
    creators: Creator[];
    selectedIds: Set<string>;
    onSelectionChange: (ids: Set<string>) => void;
    onDelete: (ids: string[]) => void;
    onStatusChange: (ids: string[], status: Creator["status"]) => void;
    onMoveToOutreach: (ids: string[]) => void;
}

const formatNumber = (val: number | string) => {
    const num = typeof val === "string" ? parseInt(val.replace(/,/g, ""), 10) : val;
    if (isNaN(num)) return val;
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
    return num.toLocaleString();
};

const statusConfig: Record<string, { label: string; className: string }> = {
    discovered: { label: "Discovered", className: "status-discovered" },
    selected: { label: "Selected", className: "status-selected" },
    contacted: { label: "Contacted", className: "status-contacted" },
    replied: { label: "Replied", className: "status-replied" },
    rejected: { label: "Rejected", className: "status-rejected" },
    converted: { label: "Converted", className: "status-converted" },
};

const CreatorGrid = ({
    creators,
    selectedIds,
    onSelectionChange,
    onDelete,
    onStatusChange,
    onMoveToOutreach,
}: CreatorGridProps) => {
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
    const [statusFilter, setStatusFilter] = useState<string>("all");

    const toggleSelect = (id: string) => {
        const next = new Set(selectedIds);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        onSelectionChange(next);
    };

    const toggleAll = () => {
        if (selectedIds.size === filtered.length) {
            onSelectionChange(new Set());
        } else {
            onSelectionChange(new Set(filtered.map((c) => c.id)));
        }
    };

    const filtered = statusFilter === "all"
        ? creators
        : creators.filter((c) => c.status === statusFilter);

    if (creators.length === 0) {
        return (
            <div className="text-center py-16 space-y-3">
                <Users className="w-12 h-12 text-muted-foreground/20 mx-auto" />
                <h3 className="text-lg font-semibold text-foreground">No creators yet</h3>
                <p className="text-sm text-muted-foreground">
                    Go to the Search tab to discover UGC creators for this campaign
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            {/* Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3">
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={toggleAll}
                        className="gap-2 text-xs"
                    >
                        {selectedIds.size === filtered.length && filtered.length > 0 ? (
                            <CheckSquare className="w-3.5 h-3.5" />
                        ) : (
                            <Square className="w-3.5 h-3.5" />
                        )}
                        {selectedIds.size > 0 ? `${selectedIds.size} selected` : "Select all"}
                    </Button>

                    {selectedIds.size > 0 && (
                        <>
                            <Button
                                size="sm"
                                onClick={() => onMoveToOutreach(Array.from(selectedIds))}
                                className="gap-2 text-xs glow-primary"
                            >
                                <MessageSquareMore className="w-3.5 h-3.5" />
                                Send to Outreach
                            </Button>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="outline" size="sm" className="gap-1 text-xs">
                                        Status <ChevronDown className="w-3 h-3" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                    {Object.entries(statusConfig).map(([key, cfg]) => (
                                        <DropdownMenuItem
                                            key={key}
                                            onSelect={() => onStatusChange(Array.from(selectedIds), key as Creator["status"])}
                                        >
                                            <span className={`w-2 h-2 rounded-full mr-2 ${cfg.className}`} style={{ background: "currentColor" }} />
                                            {cfg.label}
                                        </DropdownMenuItem>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onDelete(Array.from(selectedIds))}
                                className="gap-2 text-xs text-destructive hover:text-destructive"
                            >
                                <Trash2 className="w-3.5 h-3.5" /> Delete
                            </Button>
                        </>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    {/* Status Filter */}
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="gap-1 text-xs">
                                Filter: {statusFilter === "all" ? "All" : statusConfig[statusFilter]?.label}
                                <ChevronDown className="w-3 h-3" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                            <DropdownMenuItem onSelect={() => setStatusFilter("all")}>
                                All ({creators.length})
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            {Object.entries(statusConfig).map(([key, cfg]) => {
                                const count = creators.filter((c) => c.status === key).length;
                                return (
                                    <DropdownMenuItem
                                        key={key}
                                        onSelect={() => setStatusFilter(key)}
                                        disabled={count === 0}
                                    >
                                        {cfg.label} ({count})
                                    </DropdownMenuItem>
                                );
                            })}
                        </DropdownMenuContent>
                    </DropdownMenu>

                    {/* View Toggle */}
                    <div className="flex border border-border rounded-lg overflow-hidden">
                        <button
                            onClick={() => setViewMode("grid")}
                            className={cn(
                                "p-1.5 transition-colors",
                                viewMode === "grid" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            <LayoutGrid className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setViewMode("list")}
                            className={cn(
                                "p-1.5 transition-colors",
                                viewMode === "list" ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground"
                            )}
                        >
                            <LayoutList className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Grid */}
            <div
                className={cn(
                    "stagger-in",
                    viewMode === "grid"
                        ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
                        : "space-y-2"
                )}
            >
                {filtered.map((creator) => {
                    const isSelected = selectedIds.has(creator.id);
                    const cfg = statusConfig[creator.status] || statusConfig.discovered;

                    return viewMode === "grid" ? (
                        /* ── CARD VIEW ── */
                        <div
                            key={creator.id}
                            onClick={() => toggleSelect(creator.id)}
                            className={cn(
                                "glass-card rounded-xl p-4 cursor-pointer transition-all duration-200 group",
                                isSelected && "border-primary/50 bg-primary/5 glow-primary"
                            )}
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                                        {creator.name?.charAt(0)?.toUpperCase() || "?"}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-semibold text-foreground text-sm truncate">{creator.name}</p>
                                        <p className="text-[11px] text-muted-foreground">
                                            {creator.platform} · {creator.gender}
                                        </p>
                                    </div>
                                </div>
                                <Checkbox
                                    checked={isSelected}
                                    onClick={(e) => e.stopPropagation()}
                                    onCheckedChange={() => toggleSelect(creator.id)}
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs mb-3">
                                <div className="bg-secondary/50 rounded-lg px-2.5 py-1.5">
                                    <span className="text-muted-foreground">Followers</span>
                                    <p className="font-mono font-semibold text-foreground">{formatNumber(creator.follower_count)}</p>
                                </div>
                                <div className="bg-secondary/50 rounded-lg px-2.5 py-1.5">
                                    <span className="text-muted-foreground">Videos</span>
                                    <p className="font-mono font-semibold text-foreground">{formatNumber(creator.videos_count)}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap mb-3">
                                {creator.niche && (
                                    <Badge variant="secondary" className="text-[10px] gap-1">
                                        <Tag className="w-2.5 h-2.5" /> {creator.niche}
                                    </Badge>
                                )}
                                <Badge variant="secondary" className="text-[10px] gap-1">
                                    <Globe className="w-2.5 h-2.5" /> {creator.country}
                                </Badge>
                            </div>

                            <div className="flex items-center justify-between pt-2 border-t border-border/30">
                                <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${cfg.className}`}>
                                    {cfg.label}
                                </span>
                                <a
                                    href={creator.profile_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="text-xs text-primary hover:underline flex items-center gap-1"
                                >
                                    Profile <ExternalLink className="w-3 h-3" />
                                </a>
                            </div>
                        </div>
                    ) : (
                        /* ── LIST VIEW ── */
                        <div
                            key={creator.id}
                            onClick={() => toggleSelect(creator.id)}
                            className={cn(
                                "glass-card rounded-lg px-4 py-3 flex items-center gap-4 cursor-pointer transition-all group",
                                isSelected && "border-primary/50 bg-primary/5"
                            )}
                        >
                            <Checkbox
                                checked={isSelected}
                                onClick={(e) => e.stopPropagation()}
                                onCheckedChange={() => toggleSelect(creator.id)}
                            />
                            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                                {creator.name?.charAt(0)?.toUpperCase() || "?"}
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="font-medium text-sm text-foreground truncate">{creator.name}</p>
                                <p className="text-[11px] text-muted-foreground">{creator.platform} · {creator.country}</p>
                            </div>
                            <span className="font-mono text-xs text-foreground hidden sm:block">{formatNumber(creator.follower_count)}</span>
                            {creator.niche && (
                                <Badge variant="secondary" className="text-[10px] hidden md:flex">
                                    {creator.niche}
                                </Badge>
                            )}
                            <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${cfg.className}`}>
                                {cfg.label}
                            </span>
                            <a
                                href={creator.profile_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-primary hover:text-primary/80"
                            >
                                <ExternalLink className="w-4 h-4" />
                            </a>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default CreatorGrid;
