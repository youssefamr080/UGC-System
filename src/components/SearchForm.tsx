import { useState } from "react";
import { Search, Filter, Users, Video, Globe, MessageSquare, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { countries } from "@/data/countries";
import { languages } from "@/data/languages";

export interface SearchParams {
  platform: string;
  country: string;
  language: string;
  min_followers: number;
  max_followers: number;
  min_videos: number;
  gender: string;
  keyword: string;
}

interface SearchFormProps {
  onSubmit: (params: SearchParams) => void;
  isLoading: boolean;
}

const followerRanges = [
  { label: "0", value: 0 },
  { label: "1K", value: 1000 },
  { label: "5K", value: 5000 },
  { label: "10K", value: 10000 },
  { label: "25K", value: 25000 },
  { label: "50K", value: 50000 },
  { label: "100K", value: 100000 },
  { label: "250K", value: 250000 },
  { label: "500K", value: 500000 },
  { label: "1M", value: 1000000 },
  { label: "5M", value: 5000000 },
  { label: "10M", value: 10000000 },
];

const videoRanges = [
  { label: "0", value: 0 },
  { label: "10", value: 10 },
  { label: "25", value: 25 },
  { label: "50", value: 50 },
  { label: "100", value: 100 },
  { label: "250", value: 250 },
  { label: "500", value: 500 },
  { label: "1000", value: 1000 },
];

const SearchForm = ({ onSubmit, isLoading }: SearchFormProps) => {
  const [form, setForm] = useState<SearchParams>({
    platform: "",
    country: "",
    language: "",
    min_followers: 0,
    max_followers: 1000000,
    min_videos: 0,
    gender: "Any",
    keyword: "",
  });

  const update = (key: keyof SearchParams, value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <form onSubmit={handleSubmit} className="glass-card rounded-xl p-6 space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <div className="p-2 rounded-lg bg-primary/10">
          <Filter className="w-5 h-5 text-primary" />
        </div>
        <h2 className="text-lg font-semibold text-foreground">Search Filters</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Platform */}
        <div className="space-y-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" /> Platform
          </Label>
          <Select value={form.platform} onValueChange={(v) => update("platform", v)}>
            <SelectTrigger><SelectValue placeholder="Select platform" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="TikTok">TikTok</SelectItem>
              <SelectItem value="Instagram">Instagram</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Country */}
        <div className="space-y-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wider">Country</Label>
          <Select value={form.country} onValueChange={(v) => update("country", v)}>
            <SelectTrigger><SelectValue placeholder="Select country" /></SelectTrigger>
            <SelectContent className="max-h-60">
              {countries.map((c) => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Language */}
        <div className="space-y-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5" /> Language
          </Label>
          <Select value={form.language} onValueChange={(v) => update("language", v)}>
            <SelectTrigger><SelectValue placeholder="Select language" /></SelectTrigger>
            <SelectContent className="max-h-60">
              {languages.map((l) => (
                <SelectItem key={l} value={l}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Gender */}
        <div className="space-y-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wider">Gender</Label>
          <Select value={form.gender} onValueChange={(v) => update("gender", v)}>
            <SelectTrigger><SelectValue placeholder="Select gender" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Any">Any</SelectItem>
              <SelectItem value="Male">Male</SelectItem>
              <SelectItem value="Female">Female</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Min Followers */}
        <div className="space-y-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Min Followers
          </Label>
          <Select value={String(form.min_followers)} onValueChange={(v) => update("min_followers", Number(v))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {followerRanges.map((r) => (
                <SelectItem key={r.value} value={String(r.value)}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Max Followers */}
        <div className="space-y-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5" /> Max Followers
          </Label>
          <Select value={String(form.max_followers)} onValueChange={(v) => update("max_followers", Number(v))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {followerRanges.map((r) => (
                <SelectItem key={r.value} value={String(r.value)}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Min Videos */}
        <div className="space-y-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5" /> Min Videos
          </Label>
          <Select value={String(form.min_videos)} onValueChange={(v) => update("min_videos", Number(v))}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {videoRanges.map((r) => (
                <SelectItem key={r.value} value={String(r.value)}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Keyword */}
        <div className="space-y-2">
          <Label className="text-muted-foreground text-xs uppercase tracking-wider flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5" /> Keyword / Niche
          </Label>
          <Input
            placeholder="e.g. fitness, beauty, tech"
            value={form.keyword}
            onChange={(e) => update("keyword", e.target.value)}
            className="bg-secondary border-border"
          />
        </div>
      </div>

      <Button
        type="submit"
        disabled={isLoading || !form.platform || !form.country || !form.language}
        className="w-full sm:w-auto px-8 py-2.5 font-semibold glow-primary"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Searching Creators…
          </>
        ) : (
          <>
            <Search className="w-4 h-4 mr-2" />
            Discover Creators
          </>
        )}
      </Button>
    </form>
  );
};

export default SearchForm;
