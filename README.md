# Property Companion

An AI companion for property marketplaces. A buyer describes a home in everyday language, by typing or speaking, and gets matching homes, side-by-side comparisons and answers to follow-up questions.

**Live demo:** https://reando-assignment.vercel.app

![The companion answering a search beside the listings](docs/screenshot.jpg)

> The 24 listings are samples made for this demo. They are not real properties and were not taken from any marketplace. See [D-003](DECISIONS.md#d-003-labelled-sample-listings).

## Reading guide

| Document | What it covers |
|---|---|
| This page | The approach, main decisions, challenges and limits |
| [ARCHITECTURE.md](ARCHITECTURE.md) | How it works now and the proposed production design |
| [DECISIONS.md](DECISIONS.md) | All 21 decisions, with alternatives and trade-offs |
| [CHALLENGES.md](CHALLENGES.md) | What went wrong and how it was handled |
| [PLAN.md](PLAN.md) | The phases it was built in |

## What it does

| Ask | Result |
|---|---|
| "400 sq ft flat in Mumbai with a sea view and balcony" | Matching homes |
| "Only under 2 crore" | Narrows the same search |
| "Compare the first two" | A comparison table |
| "Which is better for a family?" | A recommendation with a drawback |
| "3 BHK sea view in Bandra under 1 crore" | Says nothing matches, then shows the closest homes and what each one misses |
| The same questions in Hindi or Hinglish, typed or spoken | Understood. Search replies are in English |

## Architecture today

**The AI understands the request; our code finds the homes.** Prices and areas in the cards and tables come straight from the listing data, never from the AI.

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

### Stack

| Part | Choice |
|---|---|
| App and API | Next.js, TypeScript, Tailwind CSS, on Vercel |
| Language model | Groq: GPT-OSS 120B, with GPT-OSS 20B as backup |
| Speech to text | Sarvam `saaras:v4` |
| Text to speech | Cartesia `sonic-3.6` |
| Data | A JSON file |

## Key decisions

Each choice follows from a constraint. The numbers refer to [DECISIONS.md](DECISIONS.md).

```mermaid
flowchart LR
    C1[A wrong price is the<br/>worst possible mistake] --> D6[D-006<br/>Code supplies the facts]
    C1 --> D11[D-011<br/>Exact filters,<br/>not vector RAG]
    D11 --> D21[D-021<br/>Check the AI's<br/>reading in code]
    C2[Groq free tier:<br/>100 requests a day per model] --> D5[D-005<br/>One AI call<br/>per message]
    C2 --> D13[D-013<br/>Browser holds the<br/>conversation]
    C3[No access to real listings] --> D3[D-003<br/>Labelled sample data]
    D3 --> D12[D-012<br/>Drawings, not photos]
    C4[API keys must stay<br/>on the server] --> D14[D-014<br/>Live preview by<br/>re-sending audio]
    C5[Buyers speak Hindi<br/>and Indian English] --> D7[D-007<br/>Sarvam]
    C5 --> D15[D-015<br/>Hindi-native voice]
```

| Decision | Why | Trade-off |
|---|---|---|
| Exact filters instead of vector RAG | Embeddings barely separate "under 2 crore" from "under 3 crore" | Wishes outside a fixed tag list are not ranked |
| One AI call per message | A tool-calling loop needs at least two, halving the free quota | Replies arrive all at once, not streamed |
| Code supplies the facts | The AI cannot invent a price in a card or table | Search summaries sound uniform |
| Live speech preview by re-sending audio | Sarvam's realtime socket would expose the key in the browser | Text updates about once a second and uses more credit |

## Challenges

| Challenge | What we did |
|---|---|
| MagicBricks could not be opened with the browser tools used for this build | Used sample listings and labelled them, rather than working around the block |
| Low AI limits: about 4 messages a minute per model | One call per message, a backup model, and a clear "please wait" message |
| The backup model sometimes drops part of a request, which looks like a correct answer | Code restores missed places, separates "around" from "budget", and asks the buyer to rephrase if nothing was understood |
| "Budget 2.5 crore" was read as "around 2.5 crore", hiding cheaper homes | A budget is now always a maximum, enforced in code |

The full list is in [CHALLENGES.md](CHALLENGES.md).

## Proposed for production

This is a proposal and is not built yet.

**Hybrid retrieval, with exact filters first.** Buyers mix hard limits, exact names and vague wishes in one sentence, and no single search method handles all three.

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

**One companion for any property site**, handing qualified buyers to Reando's broker agent.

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

[ARCHITECTURE.md](ARCHITECTURE.md) compares each part now and in production, and suggests an order to build them.

## Known limits

- **Dropped details:** if the AI misses only a floor or building-age limit, code does not notice. Each search reply repeats the filters it used, so the buyer can check.
- **Written answers:** replies to open questions are worded by the AI from the homes on screen. Unlike the cards and tables, they are not checked against the data.
- **Public demo:** there is no login or per-visitor limit, so all visitors share one free quota.
- **Conversation:** refreshing the page clears it.
- **Not included:** booking visits, contacting owners, loan calculations and rentals.

## Testing

| Suite | Checks | Latest result (24 Dec 2026) |
|---|---|---|
| `npm test` | Search rules, without the AI | 23 of 23 |
| `npm run test:ai` | 26 questions a buyer or reviewer might ask, through Groq | 24 of 26 in the last full run. Both misses were then fixed and pass when run alone; the full set has not been repeated since |

## Run it locally

Needs Node.js 20.9 or later, and API keys for Groq, Sarvam and Cartesia.

```bash
npm install
cp .env.example .env.local   # then add your three keys
npm run dev                  # http://localhost:3000
```

Text chat needs only the Groq key. Voice needs the other two.

## Where things are

| Path | Contents |
|---|---|
| `app/api/` | Routes for chat, transcription and speech |
| `lib/groq.ts` | The prompt, the output format and the backup model |
| `lib/guard.ts` | Checks on what the AI understood |
| `lib/search.ts` | Filters, ranking, closest matches and comparison |
| `components/` | Chat panel, voice input and property cards |
| `data/listings.json` | The sample listings |
| `tests/` | Both test suites |
