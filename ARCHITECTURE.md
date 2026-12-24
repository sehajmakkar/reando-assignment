# Architecture

## What we built
```
Buyer types or speaks (Sarvam)
  -> Groq reads the message -> strict JSON: must-haves, preferences, intent
  -> Our code filters exactly on must-haves (price, area, BHK, view, city)
  -> Our code ranks the rest by preference tags (quiet, family, green)
  -> Cards or comparison table built from the data
  -> Questions: Groq answers using only the homes on screen
  -> Short reply read aloud (Cartesia)
```

**Name for it:** LLM-guided structured retrieval. It is retrieval-augmented, but there is no vector search and no keyword index.

| Search type | Used now? | How |
|---|---|---|
| Structured filters | Yes | Exact comparisons in code |
| Semantic | Partly | Groq maps phrases to a fixed list of tags. No embeddings |
| Keyword | No | Localities are matched by name only |

**Limit:** a wish outside the tag list, such as "old Bombay charm", cannot be ranked.

## What production should be
**Recommendation: hybrid retrieval, with exact filters first.**

| Layer | Handles | Example |
|---|---|---|
| 1. Structured filters | Facts that must be true | Under 2 crore, 2 BHK, within 1 km of a metro |
| 2a. Keyword search | Exact names | "Lodha Bellissimo", "Hiranandani" |
| 2b. Semantic search | Meaning | "airy, good for elderly parents" |
| 3. Merge and re-rank | Best of 2a and 2b, plus freshness and listing quality | Top 5 to 10 |
| 4. Grounded answer | LLM sees only those homes | Explains and compares |

**Why not one method alone**
- Keyword only: misses meaning. "Peaceful" does not find "quiet lane".
- Semantic only: poor with numbers. "Under 2 crore" and "under 3 crore" look almost identical.
- Filters only: cannot rank vague wishes. This is our current limit.

## Production system
```
Marketplace feed -> clean, de-duplicate, tag, embed -> search index

Any website -> one script tag -> companion widget
  -> Companion API (per-site keys, rate limits, session memory)
  -> Understand -> Retrieve -> Answer
  -> Qualified buyer -> Reando's broker agent -> site visit
```

| Part | Now | Production |
|---|---|---|
| Listings | JSON file, 24 samples | Feed or API agreed with the marketplace, refreshed often |
| Search | In-memory filters and tags | Postgres with PostGIS and pgvector to start; OpenSearch at marketplace scale |
| Memory | In the browser tab | Server sessions, so a buyer can return |
| Delivery | One page | Embeddable widget, isolated per site |
| LLM | Groq free tier | Paid tier with a second provider as fallback |
| Voice | Audio re-sent each second | Realtime relay to Sarvam |
| Safety | Facts come from data | Same, plus test sets, monitoring and abuse limits |
| Outcome | An answer | A qualified lead handed to a broker, with consent |

## Suggested order
1. Real listings feed and database
2. Hybrid retrieval, measured against real buyer questions
3. Embeddable widget
4. Handover to the broker agent
5. Realtime voice
