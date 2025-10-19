# System Architecture

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         Email Servers (IMAP)                        │
│                   (Gmail, Outlook, Yahoo, etc.)                     │
└────────────────┬────────────────────────────────────────────────────┘
                 │
                 │ IMAP IDLE (Real-time)
                 │
                 v
┌────────────────────────────────────────────────────────────────────┐
│                       IMAP Sync Service                            │
│  - Persistent connections per account                              │
│  - Event-driven (no polling)                                       │
│  - Auto-reconnect with backoff                                     │
│  - Initial history sync (30 days)                                  │
└────────────────┬───────────────────────────────────────────────────┘
                 │
                 │ Parsed Email Data
                 │
                 v
┌────────────────────────────────────────────────────────────────────┐
│                      Processing Pipeline                           │
│                                                                    │
│  1. Extract metadata (from, to, subject, date)                    │
│  2. Parse body (plain text extraction)                            │
│  3. Check for duplicates (by message_id)                          │
└────────────────┬───────────────────────────────────────────────────┘
                 │
                 │
        ┌────────┴────────┬─────────────────┐
        │                 │                  │
        v                 v                  v
┌──────────────┐  ┌──────────────┐  ┌─────────────────┐
│  Supabase    │  │ Elasticsearch│  │  AI Service     │
│  (Metadata)  │  │ (Full-Text)  │  │  (Gemini API)   │
│              │  │              │  │                 │
│ - Structured │  │ - Subject    │  │ - Categorize    │
│ - Relations  │  │ - Body       │  │ - 5 Labels      │
│ - RLS        │  │ - Searchable │  │ - JSON Output   │
└──────────────┘  └──────────────┘  └────────┬────────┘
                                              │
                                              │ Category Result
                                              │
        ┌─────────────────────────────────────┴─────────┐
        │                                               │
        v                                               v
┌─────────────────────┐                    ┌──────────────────────┐
│  Update Category    │                    │  Webhook Triggers    │
│  in Both Databases  │                    │  (If "Interested")   │
└─────────────────────┘                    └──────┬────────┬──────┘
                                                   │        │
                                          ┌────────┘        └────────┐
                                          v                          v
                                   ┌───────────┐           ┌──────────────┐
                                   │   Slack   │           │ Generic      │
                                   │Notification│          │ Webhook      │
                                   └───────────┘           └──────────────┘
```

## RAG Pipeline for Reply Generation

```
┌────────────────────────────────────────────────────────────────────┐
│                        User Selects Email                          │
│                    (Click "Suggest Reply")                         │
└────────────────┬───────────────────────────────────────────────────┘
                 │
                 │ Email Body Text
                 │
                 v
┌────────────────────────────────────────────────────────────────────┐
│                   Embedding Generation                             │
│                   (Gemini text-embedding-004)                      │
│                                                                    │
│  Input:  "I'm interested in your pricing..."                      │
│  Output: [0.234, -0.567, 0.891, ... ] (768-dim vector)           │
└────────────────┬───────────────────────────────────────────────────┘
                 │
                 │ Query Vector
                 │
                 v
┌────────────────────────────────────────────────────────────────────┐
│               Vector Similarity Search (Qdrant)                    │
│                                                                    │
│  Collection: product_knowledge                                     │
│  Algorithm: Cosine Similarity                                      │
│  Top-K: 3 results                                                  │
│                                                                    │
│  Retrieved Documents:                                              │
│  1. "Our pricing starts at $29/month..."                          │
│  2. "Schedule a demo at calendly.com/..."                         │
│  3. "We integrate with Slack, Salesforce..."                      │
└────────────────┬───────────────────────────────────────────────────┘
                 │
                 │ Context Chunks (Top 3)
                 │
                 v
┌────────────────────────────────────────────────────────────────────┐
│                    Prompt Construction                             │
│                                                                    │
│  System: "You are a helpful assistant..."                         │
│  Context: [Retrieved product knowledge]                           │
│  Email: [Original incoming email]                                 │
│  Task: "Generate a professional reply..."                         │
└────────────────┬───────────────────────────────────────────────────┘
                 │
                 │ Combined Prompt
                 │
                 v
┌────────────────────────────────────────────────────────────────────┐
│              LLM Generation (Gemini 1.5 Flash)                     │
│                                                                    │
│  Model: gemini-1.5-flash                                           │
│  Temperature: Default                                              │
│  Output: Contextual email reply                                    │
└────────────────┬───────────────────────────────────────────────────┘
                 │
                 │ Generated Reply
                 │
                 v
┌────────────────────────────────────────────────────────────────────┐
│                   Display to User (Modal)                          │
│                                                                    │
│  "Thank you for your interest! Our pricing starts at $29/month    │
│   for the Starter plan. I'd be happy to schedule a demo at        │
│   your convenience. Please visit calendly.com/..."                │
└────────────────────────────────────────────────────────────────────┘
```

## Database Schema

```
┌─────────────────────────────────────────────────────────────────┐
│                      email_accounts                             │
├─────────────────────────────────────────────────────────────────┤
│ id              UUID PRIMARY KEY                                │
│ email           TEXT UNIQUE NOT NULL                            │
│ imap_host       TEXT NOT NULL                                   │
│ imap_port       INTEGER NOT NULL                                │
│ imap_username   TEXT NOT NULL                                   │
│ imap_password   TEXT NOT NULL                                   │
│ is_active       BOOLEAN DEFAULT true                            │
│ last_sync_at    TIMESTAMPTZ                                     │
│ created_at      TIMESTAMPTZ DEFAULT now()                       │
│ updated_at      TIMESTAMPTZ DEFAULT now()                       │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  │ 1:N
                  │
                  v
┌─────────────────────────────────────────────────────────────────┐
│                          emails                                 │
├─────────────────────────────────────────────────────────────────┤
│ id              UUID PRIMARY KEY                                │
│ account_id      UUID FK → email_accounts(id)                   │
│ message_id      TEXT UNIQUE NOT NULL                            │
│ folder          TEXT NOT NULL DEFAULT 'INBOX'                   │
│ subject         TEXT DEFAULT ''                                 │
│ body_preview    TEXT DEFAULT ''                                 │
│ from_address    TEXT NOT NULL                                   │
│ to_addresses    JSONB DEFAULT '[]'                              │
│ cc_addresses    JSONB DEFAULT '[]'                              │
│ date            TIMESTAMPTZ NOT NULL                            │
│ ai_category     TEXT DEFAULT 'Uncategorized'                    │
│ has_attachments BOOLEAN DEFAULT false                           │
│ is_read         BOOLEAN DEFAULT false                           │
│ indexed_at      TIMESTAMPTZ                                     │
│ created_at      TIMESTAMPTZ DEFAULT now()                       │
├─────────────────────────────────────────────────────────────────┤
│ Indexes:                                                        │
│ - idx_emails_account_folder (account_id, folder)               │
│ - idx_emails_date (date DESC)                                  │
│ - idx_emails_category (ai_category)                            │
│ - idx_emails_message_id (message_id)                           │
└─────────────────┬───────────────────────────────────────────────┘
                  │
                  │ 1:N
                  │
                  v
┌─────────────────────────────────────────────────────────────────┐
│                      webhook_logs                               │
├─────────────────────────────────────────────────────────────────┤
│ id              UUID PRIMARY KEY                                │
│ email_id        UUID FK → emails(id)                           │
│ webhook_type    TEXT NOT NULL ('slack' | 'webhook')            │
│ payload         JSONB NOT NULL                                  │
│ response_status INTEGER                                         │
│ response_body   TEXT                                            │
│ created_at      TIMESTAMPTZ DEFAULT now()                       │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│                    product_knowledge                            │
├─────────────────────────────────────────────────────────────────┤
│ id              UUID PRIMARY KEY                                │
│ title           TEXT NOT NULL                                   │
│ content         TEXT NOT NULL                                   │
│ category        TEXT NOT NULL DEFAULT 'general'                 │
│ vector_id       TEXT (Reference to Qdrant)                      │
│ created_at      TIMESTAMPTZ DEFAULT now()                       │
│ updated_at      TIMESTAMPTZ DEFAULT now()                       │
└─────────────────────────────────────────────────────────────────┘
```

## API Request Flow

```
Client Request
      │
      v
┌─────────────────┐
│  Rate Limiter   │ ← 100 req/15min per IP
└────────┬────────┘
         │
         v
┌─────────────────┐
│  CORS Handler   │
└────────┬────────┘
         │
         v
┌─────────────────┐
│  Logger         │ ← Log request
└────────┬────────┘
         │
         v
┌─────────────────────────────────────────┐
│         Route Handler                   │
│                                         │
│  GET  /api/emails                       │
│  GET  /api/emails/search                │
│  GET  /api/emails/:id                   │
│  POST /api/emails/:id/suggest-reply     │
│  GET  /api/accounts                     │
│  GET  /api/accounts/:id                 │
│  GET  /api/health                       │
└────────┬────────────────────────────────┘
         │
         v
┌──────────────────────────────────────────┐
│      Service Layer                       │
│                                          │
│  - SupabaseService                       │
│  - ElasticsearchService                  │
│  - VectorService                         │
│  - AIService                             │
│  - WebhookService                        │
└────────┬─────────────────────────────────┘
         │
         v
┌──────────────────────────────────────────┐
│    External Services                     │
│                                          │
│  - Supabase Database                     │
│  - Elasticsearch Cluster                 │
│  - Qdrant Vector DB                      │
│  - Google Gemini API                     │
│  - Slack API                             │
│  - Custom Webhooks                       │
└────────┬─────────────────────────────────┘
         │
         v
   JSON Response
```

## Service Dependencies

```
┌─────────────────────────────────────────────────────────────────┐
│                        Main Application                         │
│                         (app.ts)                                │
└───┬─────────────────────────────────────────────────────────┬───┘
    │                                                         │
    │ Initializes                                  Registers  │
    │                                                         │
    v                                                         v
┌─────────────────────┐                         ┌──────────────────┐
│  IMAP Service       │                         │   API Routes     │
│                     │                         │                  │
│  Depends on:        │                         │  - /api/emails   │
│  - SupabaseService  │                         │  - /api/accounts │
│  - ElasticsearchSvc │                         │  - /api/health   │
│  - AIService        │                         └──────────────────┘
│  - WebhookService   │
└─────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                      Service Dependencies                        │
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│  AIService                                                       │
│    ├─ GoogleGenerativeAI (Gemini API)                           │
│    └─ Config (API Key)                                           │
│                                                                  │
│  ElasticsearchService                                            │
│    ├─ @elastic/elasticsearch Client                             │
│    └─ Config (ES URL)                                            │
│                                                                  │
│  VectorService                                                   │
│    ├─ Axios (Qdrant HTTP client)                                │
│    ├─ AIService (for embeddings)                                │
│    ├─ SupabaseService (for knowledge data)                      │
│    └─ Config (Qdrant URL)                                        │
│                                                                  │
│  WebhookService                                                  │
│    ├─ Fetch API (HTTP requests)                                 │
│    ├─ SupabaseService (for logging)                             │
│    └─ Config (Webhook URLs)                                      │
│                                                                  │
│  SupabaseService                                                 │
│    ├─ @supabase/supabase-js Client                              │
│    └─ Config (Supabase URL + Key)                               │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

## Deployment Architecture (Production)

```
┌─────────────────────────────────────────────────────────────────┐
│                         Load Balancer                           │
│                      (NGINX / AWS ALB)                          │
└────────────────┬────────────────────────────────────────────────┘
                 │
         ┌───────┴────────┬──────────────┐
         │                │              │
         v                v              v
┌─────────────┐  ┌─────────────┐  ┌─────────────┐
│  App        │  │  App        │  │  App        │
│  Instance 1 │  │  Instance 2 │  │  Instance N │
│             │  │             │  │             │
│  - API      │  │  - API      │  │  - API      │
│  - IMAP     │  │  - IMAP     │  │  - IMAP     │
└──────┬──────┘  └──────┬──────┘  └──────┬──────┘
       │                │                │
       └────────────────┴────────────────┘
                        │
         ┌──────────────┼──────────────┬────────────────┐
         │              │              │                │
         v              v              v                v
┌──────────────┐ ┌─────────────┐ ┌──────────┐  ┌──────────────┐
│  Supabase    │ │Elasticsearch│ │  Qdrant  │  │ Gemini API   │
│  (Managed)   │ │  Cluster    │ │ Cluster  │  │  (External)  │
└──────────────┘ └─────────────┘ └──────────┘  └──────────────┘
```

## Error Handling Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                        Error Occurs                             │
└────────────────┬────────────────────────────────────────────────┘
                 │
         ┌───────┴───────────┬─────────────────┐
         │                   │                 │
         v                   v                 v
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│  IMAP Error     │  │  API Error      │  │  Service Error  │
└────────┬────────┘  └────────┬────────┘  └────────┬────────┘
         │                    │                    │
         v                    v                    v
┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
│ - Log error     │  │ - Log error     │  │ - Log error     │
│ - Schedule      │  │ - Return 5xx    │  │ - Retry with    │
│   reconnect     │  │ - Client msg    │  │   backoff       │
│ - Alert if      │  │ - Track metrics │  │ - Fallback      │
│   persistent    │  │                 │  │ - Alert         │
└─────────────────┘  └─────────────────┘  └─────────────────┘
```

## Security Layers

```
┌─────────────────────────────────────────────────────────────────┐
│                    Internet / Client                            │
└────────────────┬────────────────────────────────────────────────┘
                 │
                 v
         ┌───────────────┐
         │  HTTPS/TLS    │ ← Encrypted transport
         └───────┬───────┘
                 │
                 v
         ┌───────────────┐
         │  CORS Policy  │ ← Origin validation
         └───────┬───────┘
                 │
                 v
         ┌───────────────┐
         │ Rate Limiting │ ← DDoS protection
         └───────┬───────┘
                 │
                 v
         ┌───────────────┐
         │ Input Valid.  │ ← XSS/Injection prevention
         └───────┬───────┘
                 │
                 v
    ┌────────────────────────┐
    │ Supabase Row Level Sec │ ← Data access control
    └────────────────────────┘
```

---

This architecture provides:
- **Scalability**: Horizontal scaling ready
- **Reliability**: Auto-reconnect and error recovery
- **Performance**: Efficient indexing and caching
- **Security**: Multiple layers of protection
- **Maintainability**: Modular and well-documented
