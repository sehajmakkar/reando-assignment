# Architecture

The companion lets a buyer describe a home in everyday language, by typing or speaking, and get matching homes, comparisons and answers.

## How it works today

```mermaid
flowchart TD
    Buyer([Buyer]) -->|types| Chat[Chat panel]
    Buyer -->|speaks| Mic[Mic] --> STT[Sarvam<br/>speech to text] --> Chat
    Chat --> LLM[Groq reads the message]
    LLM -->|must-haves and preferences| Guard[Code checks that<br/>nothing was dropped]
    Guard --> Filter[Exact filters<br/>price, area, BHK, view, city]
    Data[(24 sample listings)] --> Filter
    Filter --> Rank[Rank by preference<br/>quiet, family, green]
    Rank --> Cards[Home cards or comparison table]
    LLM -->|question about homes on screen| Answer[Short answer]
    Cards --> Screen([Buyer sees the reply])
    Answer --> Screen
    Screen -->|if the question was spoken| TTS[Cartesia reads it aloud]
```

**Name for it:** LLM-guided structured retrieval. The AI understands the request; our code finds the homes. Prices and areas in cards and tables come straight from the data.

### One question, step by step

```mermaid
sequenceDiagram
    actor Buyer
    participant Chat as Chat panel
    participant API as Chat API
    participant Groq
    participant Search as Search code
    Buyer->>Chat: 400 sq ft in Mumbai, sea view, balcony
    Chat->>API: Message, current filters, homes on screen
    API->>Groq: What does the buyer want?
    Groq-->>API: Search, about 400 sq ft, sea view, 1 balcony
    API->>Search: Apply the filters
    Search-->>API: 4 homes
    API-->>Chat: Cards and a one-line summary
    Buyer->>Chat: Only under 2 crore
    Note over Chat,Groq: The earlier filters are sent again, so only the budget changes
```

### Which kinds of search are used

| Search type | Used now? | How |
|---|---|---|
| Structured filters | Yes | Exact comparisons in code |
| Semantic | Partly | Groq maps phrases to a fixed list of tags. No embeddings |
| Keyword | No | Areas are matched by name only |

**Limit:** a wish outside the tag list, such as "old Bombay charm", cannot be ranked.

## What production should be

**Recommendation: hybrid retrieval, with exact filters first.** This is a proposal and is not built yet.

```mermaid
flowchart TD
    Q["2 BHK under 2 crore near Hiranandani,<br/>airy and good for my parents"] --> U[LLM splits the request]
    U -->|must-haves| F[1. Exact filters<br/>2 BHK, under 2 crore]
    F --> C[Homes that qualify]
    C --> K[2a. Keyword search<br/>Hiranandani]
    C --> S[2b. Semantic search<br/>airy, good for parents]
    U -->|names| K
    U -->|meaning| S
    K --> M[3. Merge and re-rank]
    S --> M
    M --> A[4. LLM explains the top homes<br/>using only their data]
```

| Method alone | Problem |
|---|---|
| Keyword only | Misses meaning. "Peaceful" does not find "quiet lane" |
| Semantic only | Poor with numbers. "Under 2 crore" and "under 3 crore" look almost identical |
| Filters only | Cannot rank vague wishes. This is our current limit |

### The full system on any property site

```mermaid
flowchart LR
    subgraph Sites[Property websites]
        W1[Site A<br/>companion widget]
        W2[Site B<br/>companion widget]
    end
    subgraph Companion[Companion service]
        API[API<br/>site keys, limits, sessions]
        R[Hybrid retrieval]
        L[LLM, with a backup provider]
    end
    subgraph Listings[Listings pipeline]
        Feed[Marketplace feed] --> Clean[Clean, de-duplicate, tag, embed]
        Clean --> Index[(Search index)]
    end
    W1 --> API
    W2 --> API
    API --> R
    R --> Index
    R --> L
    API -->|qualified buyer, with consent| Agent[Reando broker agent] --> Visit([Site visit])
```

### Now compared with production

| Part | Now | Production |
|---|---|---|
| Listings | JSON file, 24 samples | Feed or API agreed with the marketplace, refreshed often |
| Search | In-memory filters and tags | Postgres with PostGIS and pgvector to start; OpenSearch at marketplace scale |
| Memory | In the browser tab | Server sessions, so a buyer can return |
| Delivery | One page | Embeddable widget, isolated per site |
| LLM | Groq free tier | Paid tier with a second provider as fallback |
| Voice | Audio re-sent each second | Realtime relay to Sarvam |
| Quality | Two test suites | Same, plus real buyer questions, monitoring and abuse limits |
| Outcome | An answer | A qualified lead handed to a broker, with consent |

## Suggested order
1. Real listings feed and database
2. Hybrid retrieval, measured against real buyer questions
3. Embeddable widget
4. Handover to the broker agent
5. Realtime voice
