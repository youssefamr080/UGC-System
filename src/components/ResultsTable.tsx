import { ExternalLink, User, Video, Mail, Globe, Tag } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export interface Creator {
  name: string;
  profile_url: string;
  follower_count: number | string;
  videos_count: number | string;
  contact_info: string;
  country: string;
  language: string;
  gender: string;
  niche: string;
}

interface ResultsTableProps {
  results: Creator[];
}

const formatNumber = (val: number | string) => {
  const num = typeof val === "string" ? parseInt(val.replace(/,/g, ""), 10) : val;
  if (isNaN(num)) return val;
  return num.toLocaleString();
};

const ResultsTable = ({ results }: ResultsTableProps) => {
  if (results.length === 0) return null;

  return (
    <div className="glass-card rounded-xl overflow-hidden animate-slide-up">
      <div className="p-5 border-b border-border/50 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <User className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-foreground">Results</h2>
            <p className="text-sm text-muted-foreground">{results.length} creator{results.length !== 1 && "s"} found</p>
          </div>
        </div>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-border/50 hover:bg-transparent">
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">Creator</TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">Followers</TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">Videos</TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">Niche</TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">Contact</TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">Location</TableHead>
              <TableHead className="text-muted-foreground text-xs uppercase tracking-wider">Profile</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {results.map((creator, i) => (
              <TableRow key={i} className="border-border/30 hover:bg-secondary/40 transition-colors">
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
                      {creator.name?.charAt(0)?.toUpperCase() || "?"}
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{creator.name}</p>
                      <p className="text-xs text-muted-foreground">{creator.gender} · {creator.language}</p>
                    </div>
                  </div>
                </TableCell>
                <TableCell className="font-mono text-sm text-foreground">{formatNumber(creator.follower_count)}</TableCell>
                <TableCell className="font-mono text-sm text-foreground">{formatNumber(creator.videos_count)}</TableCell>
                <TableCell>
                  <Badge variant="secondary" className="text-xs">
                    <Tag className="w-3 h-3 mr-1" />
                    {creator.niche || "—"}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground max-w-[180px] truncate">
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    {creator.contact_info || "—"}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="flex items-center gap-1 text-sm text-muted-foreground">
                    <Globe className="w-3.5 h-3.5" />
                    {creator.country}
                  </span>
                </TableCell>
                <TableCell>
                  <a
                    href={creator.profile_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-primary hover:underline text-sm font-medium"
                  >
                    Visit <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
};

export default ResultsTable;
