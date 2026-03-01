# CreatorScope — System Architecture Document

> **Version:** 1.0 | **Date:** 2026-02-25 | **Author:** Lead Full-Stack Developer

---

## 1. Tech Stack & Architecture

### Frontend

| Layer | Technology | Version |
|---|---|---|
| **Framework** | React | 18.3.1 |
| **Build Tool** | Vite (SWC plugin) | 5.4.19 |
| **Language** | TypeScript | 5.8.3 |
| **Routing** | React Router DOM | 6.30.1 |
| **State Mgmt** | React `useState` + TanStack React Query | 5.83.0 |
| **UI Components** | shadcn/ui (Radix UI primitives) | — |
| **Styling** | TailwindCSS + custom CSS variables | 3.4.17 |
| **Icons** | Lucide React | 0.462.0 |
| **Notifications** | Sonner (toast library) | 1.7.4 |
| **Forms** | React Hook Form + Zod | 7.61.1 / 3.25.76 |
| **Charts** | Recharts (installed, not yet used) | 2.15.4 |

### Backend / BaaS

| Layer | Technology |
|---|---|
| **Database** | Supabase (PostgreSQL) |
| **Auth** | None (single-user tool, RLS with open policies) |
| **Client SDK** | @supabase/supabase-js 2.97.0 |

### AI & Automation

| Layer | Technology |
|---|---|
| **Workflow Engine** | n8n (self-hosted, `localhost:5678`) |
| **AI Model** | Google Gemini (via n8n LangChain agent) |
| **Search Tool** | Tavily API (via n8n tool node) |

### Dev / Testing

| Tool | Version |
|---|---|
| Vitest | 3.2.4 |
| Testing Library (React + jest-dom) | 16.0 / 6.6.0 |
| ESLint + typescript-eslint | 9.32.0 / 8.38.0 |

---

## 2. Application Architecture

### Component Tree

```mermaid
graph TD
    App["App.tsx"]
    App --> QCP["QueryClientProvider"]
    QCP --> BR["BrowserRouter"]
    BR --> AL["AppLayout (Sidebar + Outlet)"]
    AL --> Dash["/ → Dashboard"]
    AL --> Camp["/campaigns → Campaigns"]
    AL --> CD["/campaigns/:id → CampaignDetail"]
    AL --> QS["/search → QuickSearch"]
    BR --> NF["* → NotFound"]

    CD --> SF["SearchForm"]
    CD --> CG["CreatorGrid"]
    CD --> OP["OutreachPanel"]
    QS --> SF2["SearchForm"]
    QS --> RT["ResultsTable"]
```

### Directory Structure (Source)

```
src/
├── App.tsx                     # Root router
├── index.css                   # Design system (CSS variables, utilities)
├── components/
│   ├── AppLayout.tsx           # Sidebar + <Outlet /> wrapper
│   ├── Sidebar.tsx             # Collapsible navigation sidebar
│   ├── SearchForm.tsx          # 8-field creator search form
│   ├── ResultsTable.tsx        # Read-only table (Quick Search)
│   ├── CreatorGrid.tsx         # Card/list view + bulk actions (Campaigns)
│   ├── OutreachPanel.tsx       # AI message generation + approval workflow
│   └── ui/                     # ~40 shadcn/ui components (Radix-based)
├── pages/
│   ├── Dashboard.tsx           # Stats + Quick Actions + Recent Campaigns
│   ├── Campaigns.tsx           # Campaign list + Create dialog
│   ├── CampaignDetail.tsx      # Tabbed view: Creators | Search | Outreach
│   ├── QuickSearch.tsx         # Standalone search (no DB persistence)
│   ├── Index.tsx               # Legacy standalone page (unused in routing)
│   └── NotFound.tsx            # 404 page
├── integrations/supabase/
│   ├── client.ts               # createClient<Database>() singleton
│   └── types.ts                # Auto-generated TypeScript types
├── data/
│   ├── countries.ts            # Country list for dropdowns
│   └── languages.ts            # Language list for dropdowns
└── lib/
    └── utils.ts                # cn() helper (clsx + tailwind-merge)
```

---

## 3. Database Schema

All tables live in Supabase PostgreSQL under the `public` schema. RLS is enabled with **open "allow all" policies** (single-user tool — no auth required).

### Entity Relationship Diagram

```mermaid
erDiagram
    campaigns ||--o{ creators : "has many"
    campaigns ||--o{ outreach_messages : "has many"
    campaigns ||--o{ search_history : "optionally linked"
    creators ||--o{ outreach_messages : "has many"

    campaigns {
        uuid id PK
        text name
        text description
        text status "active|paused|completed|archived"
        timestamptz created_at
        timestamptz updated_at "auto-trigger"
    }

    creators {
        uuid id PK
        uuid campaign_id FK
        text name
        text profile_url
        int follower_count
        int videos_count
        text contact_info
        text country
        text language
        text gender
        text niche
        text platform
        text status "discovered|selected|contacted|replied|rejected|converted"
        timestamptz created_at
    }

    outreach_messages {
        uuid id PK
        uuid creator_id FK
        uuid campaign_id FK
        text message_text
        text client_notes
        text outreach_channel "email|instagram_dm|tiktok_dm|whatsapp|other"
        text ai_model_used
        text status "draft|approved|sent|failed|replied"
        timestamptz sent_at
        timestamptz created_at
    }

    search_history {
        uuid id PK
        uuid campaign_id FK "nullable"
        text platform
        text country
        text language
        int min_followers
        int max_followers
        int min_videos
        text gender
        text keyword
        timestamptz created_at
    }
```

### Creator Status Pipeline

```
discovered → selected → contacted → replied → converted
                                  ↘ rejected
```

### Outreach Message Lifecycle

```
draft → approved → sent → replied
                 ↘ failed
```

---

## 4. n8n Integration

### Architecture

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant VP as Vite Proxy
    participant WH as n8n Webhook
    participant SW as Switch Node
    participant SA as Search Agent
    participant OA as Outreach Agent
    participant TV as Tavily Search
    participant GM as Google Gemini

    FE->>VP: POST /api/webhook { action, ...params }
    VP->>WH: Proxy to localhost:5678
    WH->>SW: Route by action field
    
    alt action = "search"
        SW->>SA: Search Agent
        SA->>TV: Tavily queries
        TV-->>SA: Search results
        SA->>GM: Generate structured JSON
        GM-->>SA: Creator profiles JSON
        SA-->>FE: { success, creators[], total_found }
    else action = "outreach"
        SW->>OA: Outreach Agent
        OA->>GM: Generate personalized message
        GM-->>OA: Message text
        OA-->>FE: { success, message, generated_at }
    end
```

### Single Unified Webhook

All communication goes through **one webhook endpoint**:

- **Dev:** `http://localhost:8080/api/webhook` → proxied to `http://localhost:5678/webhook-test/d283a85e-...`
- **Prod:** Direct to `VITE_WEBHOOK_URL` env variable

The `action` field in the POST body determines routing inside n8n.

---

### Search Payload (`action: "search"`)

**Request body sent by frontend:**

```json
{
  "action": "search",
  "platform": "TikTok",
  "country": "United States",
  "language": "English",
  "gender": "Female",
  "keyword": "fitness",
  "min_followers": 10000,
  "max_followers": 500000,
  "min_videos": 10
}
```

**n8n processing:**
1. Switch node routes to **UGC Creator Researcher** agent
2. Agent uses Gemini + Tavily to search for matching profiles
3. **Parse Search Results** code node cleans markdown, extracts JSON array, normalizes fields

**Response returned to frontend:**

```json
{
  "success": true,
  "total_found": 7,
  "creators": [
    {
      "name": "FitWithSarah",
      "profile_url": "https://tiktok.com/@fitwithsarah",
      "follower_count": 125000,
      "videos_count": 340,
      "contact_info": "sarah@email.com",
      "country": "United States",
      "language": "English",
      "gender": "Female",
      "niche": "Fitness"
    }
  ]
}
```

**Frontend response handling** ([CampaignDetail.tsx](file:///c:/Users/gg/Downloads/UGC%20System/creator-scope/src/pages/CampaignDetail.tsx#L103-L133)):
- Handles multiple response shapes: raw array, `{ creators: [...] }`, object with nested arrays, or indexed objects
- Unwraps `{ json: {...} }` wrappers from n8n
- Maps to standardized Creator object and inserts into `creators` table via Supabase

---

### Outreach Payload (`action: "outreach"`)

**Request body sent by frontend:**

```json
{
  "action": "outreach",
  "creator": {
    "name": "FitWithSarah",
    "profile_url": "https://tiktok.com/@fitwithsarah",
    "niche": "Fitness",
    "platform": "TikTok",
    "country": "United States",
    "language": "English",
    "follower_count": 125000,
    "contact_info": "sarah@email.com"
  },
  "client_notes": "We're a fitness brand launching a new protein powder. Budget is $200–$500 per creator.",
  "campaign_name": "Summer Fitness 2026",
  "outreach_channel": "email"
}
```

**n8n processing:**
1. Switch node routes to **Outreach Message Writer** agent
2. Agent uses Gemini to craft a personalized message adapted to the outreach channel
3. **Format Outreach Response** code node wraps the output

**Response returned to frontend:**

```json
{
  "success": true,
  "message": "Subject: Collaboration Opportunity — Summer Fitness 2026\n\nHi Sarah,\n\nI've been following your fitness journey on TikTok...",
  "generated_at": "2026-02-25T16:30:00.000Z"
}
```

**Frontend response handling** ([OutreachPanel.tsx](file:///c:/Users/gg/Downloads/UGC%20System/creator-scope/src/components/OutreachPanel.tsx#L115-L130)):
- Extracts `message` from response (falls back to `text`, `output`, or stringify)
- If webhook fails, falls back to a **local template generator** (not AI-powered)
- Saves to `outreach_messages` table with `status: "draft"`

---

## 5. User Flow

### Flow 1: Campaign-Based Creator Discovery & Outreach

```mermaid
flowchart TD
    A["🏠 Dashboard"] -->|"Click 'New Campaign'"| B["📋 Create Campaign Dialog"]
    B -->|"Enter name + description"| C["📂 Campaign Detail Page"]
    
    C -->|"Switch to Search tab"| D["🔍 Search Form"]
    D -->|"Fill filters → Click 'Discover'"| E["⏳ n8n Webhook (action: search)"]
    E --> F["✅ Results auto-saved to DB as 'discovered'"]
    F --> G["👥 Creators Tab (card/list view)"]
    
    G -->|"Select creators → 'Send to Outreach'"| H["Status → 'selected'"]
    H --> I["📨 Outreach Tab"]
    
    I -->|"Write client notes + pick channel"| J["🤖 Click 'Generate for All'"]
    J --> K["n8n Webhook (action: outreach)"]
    K --> L["💬 AI-crafted personalized message per creator"]
    
    L -->|"Review message"| M{"Approve?"}
    M -->|"Yes"| N["✅ Status: approved → creator: contacted"]
    M -->|"Edit"| O["✏️ Edit in dialog → Save"]
    
    N -->|"After manual send"| P["📤 Click 'Mark Sent'"]
    P --> Q["✅ Status: sent + sent_at timestamp"]
```

### Step-by-Step Walkthrough

| Step | Page | Action | What Happens |
|---|---|---|---|
| 1 | Dashboard | Click "New Campaign" | Opens create dialog |
| 2 | Create Dialog | Enter name + description → Create | Campaign saved to `campaigns` table, redirected to Campaign Detail |
| 3 | Campaign Detail → Search tab | Fill 8 search filters → "Discover Creators" | POST to n8n webhook with `action: "search"` |
| 4 | (auto) | n8n returns creators | Parsed, normalized, inserted into `creators` table with `status: discovered` |
| 5 | Campaign Detail → Creators tab | View in card or list mode, filter by status | Browse all discovered creators |
| 6 | Creators tab | Select checkboxes → "Send to Outreach" | Status updated to `selected`, switches to Outreach tab |
| 7 | Campaign Detail → Outreach tab | Write notes, pick channel, click "Generate for All" | POST to n8n webhook with `action: "outreach"` per creator |
| 8 | Outreach tab | Review generated message or edit it | Message saved as `draft` in `outreach_messages` |
| 9 | Outreach tab | Click "Approve" | Message status → `approved`, creator status → `contacted` |
| 10 | Outreach tab | Manually send message externally, click "Mark Sent" | Message status → `sent`, `sent_at` timestamped |

### Flow 2: Quick Search (No Campaign)

| Step | Page | Action |
|---|---|---|
| 1 | Quick Search | Fill filters → "Discover Creators" |
| 2 | Results displayed in read-only table | View profile links, follower counts, etc. |
| 3 | (no persistence) | Results lost on page refresh |

---

## 6. Current State & Limitations

### ✅ Fully Functional

| Feature | Details |
|---|---|
| **Search → n8n → Display** | Full pipeline: form → webhook → AI search → parse → render |
| **Campaign CRUD** | Create, list, filter, status change (active/paused/completed/archived) |
| **Creator Persistence** | Search results auto-saved to DB with campaign association |
| **Creator Management** | Card/list views, bulk select, status change, delete, filter by status |
| **AI Outreach Generation** | Per-creator or bulk; channel-adaptive (email/DM/WhatsApp) |
| **Message Workflow** | Draft → Edit → Approve → Mark Sent (full lifecycle in DB) |
| **Dashboard Stats** | Real-time counts from Supabase (campaigns, creators, messages, active ops) |
| **Collapsible Sidebar** | Animated, with active link detection |
| **Dark Theme** | Full custom HSL color system |
| **Local Template Fallback** | OutreachPanel generates basic messages if n8n webhook is unreachable |

### ⚠️ Limitations & Known Gaps

| Area | Issue | Impact | Recommendation |
|---|---|---|---|
| **Authentication** | None. RLS policies are fully open ("allow all") | Anyone with the Supabase URL can read/write all data | Add Supabase Auth + proper RLS policies before exposing publicly |
| **Outreach Sending** | Messages are not auto-sent. User must manually copy → send → click "Mark Sent" | No native email/DM/WhatsApp integration | Integrate SendGrid (email), Instagram Graph API, or WhatsApp Business API for auto-send |
| **Search Accuracy** | AI (Gemini + Tavily) estimates follower counts and fabrication risk exists | Creator data may be inaccurate | Consider integrating official TikTok/Instagram APIs or services like Modash/Upfluence for verified data |
| **Dashboard Charts** | Recharts is installed but no charts are rendered | Dashboard shows only numeric stat cards | Add funnel charts, time-series, and conversion rate visualizations |
| **Index.tsx** | Legacy standalone page exists at [src/pages/Index.tsx](file:///c:/Users/gg/Downloads/UGC%20System/creator-scope/src/pages/Index.tsx) but is not in the router | Dead code | Either delete or wire it as an alternative landing page |
| **Testing** | Only a single [example.test.ts](file:///c:/Users/gg/Downloads/UGC%20System/creator-scope/src/test/example.test.ts) file exists | No real test coverage | Write unit tests for data parsing, integration tests for Supabase queries |
| **Duplicate Detection** | No dedup logic when running the same search multiple times in a campaign | Duplicate creators in the DB | Add unique constraint on [(campaign_id, profile_url)](file:///c:/Users/gg/Downloads/UGC%20System/creator-scope/src/App.tsx#15-34) or check before insert |
| **Pagination** | No pagination on creator grids or campaign lists | Will degrade with 100+ records | Add cursor-based pagination with Supabase `.range()` |
| **Error Boundary** | No React error boundaries | Unhandled errors crash the whole app | Add error boundaries around major page sections |
| **Environment Config** | Webhook URL is hardcoded as fallback in multiple files | Messy to update across files | Centralize in a single [config.ts](file:///c:/Users/gg/Downloads/UGC%20System/creator-scope/vite.config.ts) utility |
| **n8n in Test Mode** | Webhook uses `webhook-test/` path (requires workflow to be in "Execute" mode) | Not production-ready | Switch to `webhook/` path after activating the workflow in production mode |
| **Rate Limiting** | No throttle on "Generate for All" — fires sequentially with no delay | Could hit Gemini API rate limits | Add delay between requests or use n8n batch processing |

### 🔮 Recommended High-Ticket Upgrades

1. **Auto-Send Integration** — Email via SendGrid/Resend, DMs via platform APIs
2. **Creator Verification** — Cross-reference with official APIs for accurate metrics
3. **Analytics Dashboard** — Recharts funnel: discovered → contacted → replied → converted
4. **Multi-User Auth** — Supabase Auth + team roles + proper RLS
5. **Template Library** — Save & reuse successful outreach templates
6. **A/B Testing** — Generate 2 message variants per creator, track response rates
7. **Webhook Monitoring** — Track n8n success/failure rates, average response times
8. **CSV Export** — Export creator lists and outreach logs for reporting
