import { useState, useEffect } from "react";
import {
    MessageSquareMore,
    Sparkles,
    Send,
    Loader2,
    CheckCircle2,
    XCircle,
    Eye,
    Pencil,
    User,
    Mail,
    Phone,
    Instagram,
    Hash,
    RefreshCw,
    Rocket,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import type { Tables } from "@/integrations/supabase/types";
import { cn } from "@/lib/utils";
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from "@/components/ui/tooltip";

type Creator = Tables<"creators">;
type OutreachMessage = Tables<"outreach_messages">;

interface OutreachPanelProps {
    campaignId: string;
    campaignName: string;
    creators: Creator[];
    onRefresh: () => void;
}

const WEBHOOK_URL = import.meta.env.DEV
    ? "/api/webhook"
    : (import.meta.env.VITE_WEBHOOK_URL || "http://localhost:5678/webhook-test/d283a85e-7554-474a-82d3-e4bc9e3b917e");

const channelOptions = [
    { value: "email", label: "Email", icon: Mail },
    { value: "instagram_dm", label: "Instagram DM", icon: Instagram },
    { value: "tiktok_dm", label: "TikTok DM", icon: Hash },
    { value: "whatsapp", label: "WhatsApp", icon: Phone },
    { value: "other", label: "Other", icon: MessageSquareMore },
];

const OutreachPanel = ({ campaignId, campaignName, creators, onRefresh }: OutreachPanelProps) => {
    const [clientNotes, setClientNotes] = useState("");
    const [selectedChannel, setSelectedChannel] = useState<string>("email");
    const [generating, setGenerating] = useState(false);
    const [messages, setMessages] = useState<OutreachMessage[]>([]);
    const [loadingMessages, setLoadingMessages] = useState(true);
    const [previewMessage, setPreviewMessage] = useState<OutreachMessage | null>(null);
    const [editText, setEditText] = useState("");
    const [selectedCreatorId, setSelectedCreatorId] = useState<string | null>(null);
    const [sendingMessageId, setSendingMessageId] = useState<string | null>(null);

    useEffect(() => {
        loadMessages();
    }, [campaignId]);

    const loadMessages = async () => {
        try {
            const { data, error } = await supabase
                .from("outreach_messages")
                .select("*")
                .eq("campaign_id", campaignId)
                .order("created_at", { ascending: false });

            if (error) throw error;
            setMessages(data || []);
        } catch (err) {
            console.error("Load messages error:", err);
        } finally {
            setLoadingMessages(false);
        }
    };

    const generateMessage = async (creator: Creator) => {
        setGenerating(true);
        setSelectedCreatorId(creator.id);

        try {
            const payload = {
                action: "outreach",
                creator: {
                    name: creator.name,
                    profile_url: creator.profile_url,
                    niche: creator.niche,
                    platform: creator.platform,
                    country: creator.country,
                    language: creator.language,
                    follower_count: creator.follower_count,
                    contact_info: creator.contact_info,
                },
                client_notes: clientNotes,
                campaign_name: campaignName,
                outreach_channel: selectedChannel,
            };

            let messageText = "";

            try {
                const res = await fetch(WEBHOOK_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });

                if (!res.ok) throw new Error(`Webhook returned ${res.status}`);
                const data = await res.json();
                messageText = data.message || data.text || data.output || JSON.stringify(data);
            } catch (webhookErr) {
                console.warn("Webhook failed, using local template:", webhookErr);
                // Fallback: generate a template locally if webhook fails
                messageText = generateLocalTemplate(creator, clientNotes, campaignName, selectedChannel);
            }

            // Save to DB
            const { error } = await supabase.from("outreach_messages").insert({
                creator_id: creator.id,
                campaign_id: campaignId,
                message_text: messageText,
                client_notes: clientNotes || null,
                outreach_channel: selectedChannel as OutreachMessage["outreach_channel"],
                ai_model_used: "gemini-via-n8n",
                status: "draft",
            });

            if (error) throw error;

            toast.success(`Message generated for ${creator.name}!`);
            loadMessages();
        } catch (err: any) {
            console.error("Generate error:", err);
            toast.error(err.message || "Failed to generate message");
        } finally {
            setGenerating(false);
            setSelectedCreatorId(null);
        }
    };

    const generateForAll = async () => {
        const eligibleCreators = creators.filter(
            (c) => !messages.some((m) => m.creator_id === c.id)
        );

        if (eligibleCreators.length === 0) {
            toast.info("All selected creators already have messages");
            return;
        }

        for (const creator of eligibleCreators) {
            await generateMessage(creator);
        }
    };

    const handleApprove = async (msg: OutreachMessage) => {
        const { error } = await supabase
            .from("outreach_messages")
            .update({ status: "approved" })
            .eq("id", msg.id);

        if (error) {
            toast.error("Failed to approve");
        } else {
            toast.success("Message approved ✓");
            // Also update creator status to contacted
            await supabase
                .from("creators")
                .update({ status: "contacted" })
                .eq("id", msg.creator_id);
            loadMessages();
            onRefresh();
        }
    };

    const isValidEmail = (value: string | null | undefined): boolean => {
        if (!value) return false;
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
    };

    const handleAutoSend = async (msg: OutreachMessage) => {
        const creator = creators.find((c) => c.id === msg.creator_id);
        const creatorEmail = creator?.contact_info?.trim() || "";

        if (!isValidEmail(creatorEmail)) {
            toast.error("Cannot auto-send: creator has no valid email address");
            return;
        }

        setSendingMessageId(msg.id);

        try {
            const res = await fetch(WEBHOOK_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "send_email",
                    message_id: msg.id,
                    creator_email: creatorEmail,
                    message_body: msg.message_text,
                    campaign_name: campaignName,
                }),
            });

            if (!res.ok) throw new Error(`Webhook returned ${res.status}`);

            const data = await res.json();

            if (data.success === false) {
                throw new Error(data.error || "Send failed");
            }

            // Update DB: mark as sent
            const { error } = await supabase
                .from("outreach_messages")
                .update({ status: "sent", sent_at: new Date().toISOString() })
                .eq("id", msg.id);

            if (error) throw error;

            // Update creator status to contacted
            if (creator) {
                await supabase
                    .from("creators")
                    .update({ status: "contacted" })
                    .eq("id", creator.id);
            }

            toast.success("Message sent successfully! 🚀");
            loadMessages();
            onRefresh();
        } catch (err: any) {
            console.error("Auto-send error:", err);
            toast.error(err.message || "Failed to send message");
        } finally {
            setSendingMessageId(null);
        }
    };

    const handleMarkSent = async (msg: OutreachMessage) => {
        const { error } = await supabase
            .from("outreach_messages")
            .update({ status: "sent", sent_at: new Date().toISOString() })
            .eq("id", msg.id);

        if (error) {
            toast.error("Failed to update");
        } else {
            toast.success("Marked as sent!");
            loadMessages();
        }
    };

    const handleSaveEdit = async () => {
        if (!previewMessage) return;
        const { error } = await supabase
            .from("outreach_messages")
            .update({ message_text: editText })
            .eq("id", previewMessage.id);

        if (error) {
            toast.error("Failed to save edit");
        } else {
            toast.success("Message updated!");
            setPreviewMessage(null);
            loadMessages();
        }
    };

    const handleDelete = async (msgId: string) => {
        const { error } = await supabase.from("outreach_messages").delete().eq("id", msgId);
        if (error) {
            toast.error("Failed to delete");
        } else {
            toast.success("Message deleted");
            loadMessages();
        }
    };

    const statusIcons: Record<string, React.ReactNode> = {
        draft: <Pencil className="w-3 h-3" />,
        approved: <CheckCircle2 className="w-3 h-3" />,
        sent: <Send className="w-3 h-3" />,
        failed: <XCircle className="w-3 h-3" />,
        replied: <MessageSquareMore className="w-3 h-3" />,
    };

    const statusStyles: Record<string, string> = {
        draft: "status-selected",
        approved: "status-discovered",
        sent: "status-contacted",
        failed: "status-rejected",
        replied: "status-replied",
    };

    return (
        <div className="space-y-6">
            {/* Configuration */}
            <div className="glass-card rounded-xl p-6 space-y-5">
                <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-purple-500/10">
                        <Sparkles className="w-5 h-5 text-purple-400" />
                    </div>
                    <div>
                        <h2 className="text-lg font-semibold text-foreground">AI Outreach Generator</h2>
                        <p className="text-xs text-muted-foreground">
                            Write your notes and the AI will craft personalized messages for each creator
                        </p>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="space-y-2">
                        <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                            Your Notes & Instructions for the AI
                        </Label>
                        <Textarea
                            placeholder="e.g. We're a fitness brand launching a new protein powder. We want UGC creators to try it and post honest reviews. Budget is $200–$500 per creator. Tone should be friendly and professional."
                            value={clientNotes}
                            onChange={(e) => setClientNotes(e.target.value)}
                            rows={4}
                            className="bg-secondary border-border"
                        />
                    </div>

                    <div className="flex flex-col sm:flex-row gap-4">
                        <div className="space-y-2 flex-1">
                            <Label className="text-xs uppercase tracking-wider text-muted-foreground">
                                Preferred Channel
                            </Label>
                            <Select value={selectedChannel} onValueChange={setSelectedChannel}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {channelOptions.map((ch) => (
                                        <SelectItem key={ch.value} value={ch.value}>
                                            <span className="flex items-center gap-2">
                                                <ch.icon className="w-3.5 h-3.5" /> {ch.label}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex items-end gap-2">
                            <Button
                                onClick={generateForAll}
                                disabled={generating || creators.length === 0}
                                className="gap-2 glow-primary"
                            >
                                {generating ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Sparkles className="w-4 h-4" />
                                )}
                                Generate for All ({creators.length})
                            </Button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Ready Creators */}
            {creators.length > 0 && (
                <div className="glass-card rounded-xl p-6">
                    <h3 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                        <User className="w-4 h-4 text-primary" />
                        Selected Creators ({creators.length})
                    </h3>
                    <div className="space-y-2">
                        {creators.map((creator) => {
                            const hasMessage = messages.some((m) => m.creator_id === creator.id);
                            return (
                                <div
                                    key={creator.id}
                                    className="flex items-center gap-3 p-3 rounded-lg bg-secondary/30 hover:bg-secondary/50 transition-colors"
                                >
                                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                                        {creator.name?.charAt(0)?.toUpperCase()}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-foreground truncate">{creator.name}</p>
                                        <p className="text-[11px] text-muted-foreground">
                                            {creator.platform} · {creator.contact_info || "No contact info"}
                                        </p>
                                    </div>
                                    {hasMessage ? (
                                        <Badge variant="secondary" className="text-[10px] gap-1 bg-emerald-500/10 text-emerald-400">
                                            <CheckCircle2 className="w-3 h-3" /> Has Message
                                        </Badge>
                                    ) : (
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            onClick={() => generateMessage(creator)}
                                            disabled={generating}
                                            className="gap-1 text-xs"
                                        >
                                            {generating && selectedCreatorId === creator.id ? (
                                                <Loader2 className="w-3 h-3 animate-spin" />
                                            ) : (
                                                <Sparkles className="w-3 h-3" />
                                            )}
                                            Generate
                                        </Button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Generated Messages */}
            {messages.length > 0 && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                            <MessageSquareMore className="w-5 h-5 text-primary" />
                            Generated Messages ({messages.length})
                        </h3>
                        <Button variant="outline" size="sm" onClick={loadMessages} className="gap-1 text-xs">
                            <RefreshCw className="w-3.5 h-3.5" /> Refresh
                        </Button>
                    </div>

                    <div className="space-y-3 stagger-in">
                        {messages.map((msg) => {
                            const creator = creators.find((c) => c.id === msg.creator_id);
                            return (
                                <div key={msg.id} className="glass-card rounded-xl p-5 space-y-3">
                                    <div className="flex items-start justify-between gap-4">
                                        <div className="flex items-center gap-3">
                                            <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                                                {creator?.name?.charAt(0)?.toUpperCase() || "?"}
                                            </div>
                                            <div>
                                                <p className="font-medium text-foreground text-sm">
                                                    {creator?.name || "Unknown Creator"}
                                                </p>
                                                <div className="flex items-center gap-2 mt-0.5">
                                                    <span className={`text-[10px] px-2 py-0.5 rounded-full border font-medium inline-flex items-center gap-1 ${statusStyles[msg.status]}`}>
                                                        {statusIcons[msg.status]} {msg.status}
                                                    </span>
                                                    <Badge variant="secondary" className="text-[10px]">
                                                        {channelOptions.find((c) => c.value === msg.outreach_channel)?.label || msg.outreach_channel}
                                                    </Badge>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => {
                                                    setPreviewMessage(msg);
                                                    setEditText(msg.message_text);
                                                }}
                                                className="h-8 w-8 p-0"
                                            >
                                                <Eye className="w-4 h-4" />
                                            </Button>

                                            {msg.status === "draft" && (
                                                <Button
                                                    size="sm"
                                                    onClick={() => handleApprove(msg)}
                                                    className="gap-1 text-xs h-8"
                                                >
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                                                </Button>
                                            )}
                                            {msg.status === "approved" && (() => {
                                                const creator = creators.find((c) => c.id === msg.creator_id);
                                                const hasEmail = isValidEmail(creator?.contact_info);
                                                const isSending = sendingMessageId === msg.id;

                                                return (
                                                    <div className="flex items-center gap-1.5">
                                                        <Tooltip>
                                                            <TooltipTrigger asChild>
                                                                <span className="inline-flex">
                                                                    <Button
                                                                        size="sm"
                                                                        onClick={() => handleAutoSend(msg)}
                                                                        disabled={!hasEmail || isSending}
                                                                        className="gap-1.5 text-xs h-8 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                                                                    >
                                                                        {isSending ? (
                                                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                        ) : (
                                                                            <Rocket className="w-3.5 h-3.5" />
                                                                        )}
                                                                        {isSending ? "Sending…" : "Auto-Send"}
                                                                    </Button>
                                                                </span>
                                                            </TooltipTrigger>
                                                            {!hasEmail && (
                                                                <TooltipContent side="top">
                                                                    <p className="text-xs">Valid email required for auto-send</p>
                                                                </TooltipContent>
                                                            )}
                                                        </Tooltip>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => handleMarkSent(msg)}
                                                            className="gap-1 text-xs h-8"
                                                        >
                                                            <Send className="w-3.5 h-3.5" /> Manual
                                                        </Button>
                                                    </div>
                                                );
                                            })()}
                                        </div>
                                    </div>

                                    <div className="bg-secondary/40 rounded-lg p-3 text-sm text-foreground/90 whitespace-pre-wrap max-h-32 overflow-y-auto">
                                        {msg.message_text}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Edit Dialog */}
            <Dialog open={!!previewMessage} onOpenChange={() => setPreviewMessage(null)}>
                <DialogContent className="sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>Edit Message</DialogTitle>
                    </DialogHeader>
                    <Textarea
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        rows={10}
                        className="bg-secondary border-border font-mono text-sm"
                    />
                    <DialogFooter className="gap-2">
                        <Button variant="outline" onClick={() => setPreviewMessage(null)}>
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                                handleDelete(previewMessage!.id);
                                setPreviewMessage(null);
                            }}
                        >
                            Delete
                        </Button>
                        <Button onClick={handleSaveEdit} className="gap-2">
                            Save Changes
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
};

// ── Local template fallback ──
function generateLocalTemplate(
    creator: Creator,
    notes: string,
    campaignName: string,
    channel: string
): string {
    const greeting = channel === "email"
        ? `Subject: Collaboration Opportunity — ${campaignName}\n\nHi ${creator.name},`
        : `Hi ${creator.name}! 👋`;

    return `${greeting}

I came across your ${creator.platform || "social media"} profile and I'm really impressed with your content${creator.niche ? ` in the ${creator.niche} space` : ""}. Your authentic style and ${creator.follower_count?.toLocaleString() || ""} engaged followers caught our attention!

${notes ? `About this opportunity:\n${notes}\n` : ""}We'd love to discuss a potential collaboration for our "${campaignName}" campaign. 

Would you be open to a quick chat about this? I'd love to share more details about what we have in mind.

Looking forward to hearing from you!
Best regards`;
}

export default OutreachPanel;
