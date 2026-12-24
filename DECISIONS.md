# Decisions

Status is **Accepted**, **Proposed** (awaiting Sehaj's approval), **Open** or **Superseded**.

| ID | Decision | Status |
|---|---|---|
| D-001 | Scope: buyer-side companion with search, comparison and questions | Accepted |
| D-002 | One Next.js app with a JSON file, no database | Accepted |
| D-003 | Labelled sample listings | Accepted |
| D-004 | Groq as LLM provider | Accepted |
| D-005 | One structured LLM call per message | Accepted |
| D-006 | Code, not the LLM, produces property facts | Accepted |
| D-007 | Sarvam for speech to text | Accepted |
| D-008 | Cartesia for text to speech | Accepted |
| D-009 | Push-to-talk rather than a live voice call | Accepted |
| D-010 | Demo from the laptop | Superseded by D-017 |
| D-011 | Structured retrieval plus tag ranking, not vector RAG | Accepted |
| D-012 | Drawn illustrations instead of photos | Accepted |
| D-013 | The browser holds the conversation state | Accepted |
| D-014 | Live speech preview by re-sending audio, not a socket | Accepted |
| D-015 | Hindi-native Cartesia voice, only for spoken questions | Accepted |
| D-016 | Production search: hybrid retrieval with exact filters first | Proposed |
| D-017 | Deploy to Vercel | Accepted |
| D-018 | Two ways to finish speaking: edit first, or send now | Accepted |
| D-019 | Two test suites: free rules, and real AI questions | Accepted |
| D-020 | Filters accept several values and exclusions | Accepted |
| D-021 | Check the AI's reading in code | Accepted |

## D-001: Scope
**Decision:** Build the buyer's side: plain-language search, follow-up refinements, comparison tables, and questions about the homes shown.
**Why:** This is what the assignment asks for, and it complements Reando's broker-side agent.
**Not doing now:** Login, payments, a broker dashboard, WhatsApp. None helps show the core idea in the time available.

## D-002: One Next.js app with a JSON file
**Why:** UI and API routes share one project and one command. 20 to 30 listings filter instantly in memory.
**Rejected:** A separate Python backend (two services to run), Postgres (setup time, no benefit at this size), a vector database (price, area and bedrooms need exact filters, not similarity).
**Trade-off:** Thousands of listings would need a real database. Search sits behind one function so it can be replaced.

## D-003: Labelled sample listings
**Decision:** Option A below, approved by Sehaj on 24 Dec 2026. The app says on screen that the data is sample data.
**Wanted:** 20 to 30 real MagicBricks listings with images.
**Problem:** The assistant's browser tools are not permitted to open MagicBricks (C-001).

| Option | For | Against |
|---|---|---|
| A. Sample listings, labelled as sample | Ready in minutes, covers every demo question | Not real inventory |
| B. Sehaj supplies a few real listings, sample data fills the rest | Some real inventory | Takes Sehaj's time before the demo |
| C. Try a different marketplace | Real inventory | May also be blocked; terms and image rights need checking |

**Why A:** It is the only option that fits the deadline. B can still be added. All options use the same format, so the data can be replaced without code changes.
**In production:** A listings feed or API agreed with the marketplace.

## D-004: Groq as LLM provider
**Decision:** `openai/gpt-oss-120b`, falling back to `openai/gpt-oss-20b` if rate limited.
**Why:** Sehaj has a key, there is a free tier, and Groq lists about 500 tokens per second. Both models support strict JSON output.
**Rejected:** Claude Sonnet (first suggestion; needs paid credit). Llama 3.3 70B on Groq (listed as Enterprise only).
**Trade-off:** Tight limits. See D-005.

## D-005: One structured LLM call per message
**Decision:** Each message makes one call that returns strict JSON: intent, filters, which homes are meant, and an answer if it is a question.
**Why:** Groq's published table shows 10 requests a minute, 100 a day and 8K tokens a minute for each of these models. A tool-calling loop needs at least two calls per message, halving what we can do.
**Rejected:** A tool-calling loop (more flexible, more requests). Sending every listing each time (uses up the token limit). We send only the homes currently on screen.
**Trade-off:** Strict JSON on Groq cannot stream, so the reply arrives all at once.
**Confirmed:** A live call on 24 Dec returned limits of 100 requests a day and 8,000 tokens a minute.

## D-006: Code produces property facts
**Decision:** Cards, tables and result summaries are built from the listing data. The LLM writes text only for open questions, using the homes on screen.
**Why:** A wrong price or area is the most damaging mistake a property assistant can make.
**Trade-off:** Search summaries sound a little more uniform.

## D-007: Sarvam for speech to text
**Decision:** `saaras:v4`, `transcribe` mode, automatic language detection.
**Why:** Built for Indian English and 22 Indian languages. It accepts `keyterms`, so we can bias it toward names like Bandra, Worli and BHK. It also accepts the WebM audio that Chrome records.
**Rejected:** Chrome's built-in recognition (free, but browser dependent). Groq Whisper (one less key, but no Indian-language focus).
**Trade-off:** 30 seconds of audio at most per request, so recording stops at 25.

## D-008: Cartesia for text to speech
**Decision:** `sonic-3.6`, returned as MP3 from a server route.
**Why:** Its docs describe better pronunciation of Indian names and places, and Hinglish support.
**Rejected:** Sarvam text to speech (one vendor for both, but Sehaj chose Cartesia). Browser speech (robotic).
**Trade-off:** One more key and network call. We speak only a short summary, never the table.

## D-009: Push-to-talk
**Decision:** Tap the mic, speak, see the transcript in chat, hear a short reply.
**Why:** Simple and dependable, and voice reuses the text chat.
**Rejected:** A live interruptible call. It needs streaming audio and turn detection, too much for this deadline.

## D-010: Demo from the laptop
**Why:** No deployment problems just before the call, and microphone access works on localhost.
**Later:** Deploy to Vercel with the keys as environment variables.

## D-011: Structured retrieval plus tag ranking, not vector RAG
**Decision:** Groq turns the message into must-haves and preferences. Code filters on the must-haves, then ranks by preference tags. Groq answers questions using only the homes on screen.
**Why:** Price, area and bedrooms need exact comparison, which embeddings do poorly. With 24 listings, a vector index adds a service and delay for almost no gain. Groq already does the semantic step by mapping phrases such as "peaceful for my parents" to stored tags.
**Rejected:** Pure vector RAG (would confuse "under 2 crore" with "under 3 crore"). Keyword search alone (misses meaning). Full hybrid retrieval now (not worth it at this size).
**Trade-off:** Preferences outside the tag list are not ranked, so the reply should say so.
**At scale:** Exact filters first, then keyword plus vector search over descriptions, merged and re-ranked.

## D-012: Drawn illustrations instead of photos
**Why:** The listings are samples. Real photos would suggest they are real homes, and would need usage rights.
**Trade-off:** Less realistic. Real photos can be added with real listings.

## D-013: The browser holds the conversation state
**Decision:** Each message carries the current filters, the homes on screen and the last four messages. The server stores nothing.
**Why:** Follow-ups such as "only under 2 crore" work without a database or login.
**Rejected:** Server sessions (need storage). Sending the full chat history (uses up the token limit).
**Trade-off:** Refreshing the page clears the conversation.

## D-014: Live speech preview by re-sending audio, not a socket
**Decision:** While someone speaks, the browser sends the audio so far to `/api/transcribe` about once a second and shows the result. On stop, the whole recording is transcribed once more and that text goes to the LLM.
**Why:** Sarvam's realtime WebSocket needs the API key in the browser, which breaks our rule that keys stay on the server. The alternative, a separate relay server, did not fit the deadline.
**Rejected:** Direct browser socket (exposes the key). Chrome's built-in recognition for the preview (a second engine whose text could differ from the final).
**Trade-off:** Text arrives in steps of about a second, not word by word, and the same audio is transcribed several times, which costs more Sarvam credit.
**Later:** A relay server using Sarvam's realtime endpoint.

## D-015: Hindi-native voice, only for spoken questions
**Decision:** Cartesia's "Riva" voice. Replies are read aloud only when the question was spoken, with a checkbox to turn it off.
**Why:** No voice in Cartesia's list was tagged Indian English, and a Hindi-native voice suits Indian place names. Someone typing usually does not expect sound.
**Trade-off:** Tables are not read out, only the short summary.

## D-016: Production search is hybrid, with exact filters first
**Decision:** Filter on facts, then combine keyword and semantic search, then re-rank. See ARCHITECTURE.md.
**Why:** Buyers mix hard limits, exact names and vague wishes in one sentence. No single method handles all three.
**Trade-off:** More to run and tune, which is only worthwhile with thousands of listings.

## D-017: Deploy to Vercel
**Decision:** Host at https://reando-assignment.vercel.app. Sehaj adds the keys in Vercel's settings.
**Why:** Gives a link to share, and is the simplest host for Next.js.
**Trade-off:** The link is public, so every visitor shares the same free API limits. There is no per-visitor limit yet.

## D-018: Two ways to finish speaking
**Decision:** While listening, "Stop and edit" puts the words in the input box and "Send now" asks straight away. Replies are read aloud for both, because the question was spoken. Typed questions stay silent.
**Why:** Requested by Sehaj. Editing lets a buyer fix a misheard name before using an AI request; sending is faster when the preview looks right.
**Detail:** Reaching the 25-second limit counts as "edit", so nothing is sent without a tap.

## D-019: Two test suites
**Decision:** `npm test` checks the search rules without the AI. `npm run test:ai` sends questions a reviewer might ask through the real chat route.
**Why:** The rules are exact, so they can be tested for free on every change. The AI's reading of a sentence can only be tested by asking it.
**Trade-off:** The AI suite uses one Groq request per question, about a quarter of one model's daily limit, and takes a few minutes. Run it after changing the prompt, not on every change.

## D-020: Filters accept several values and exclusions
**Decision:** Cities, areas and BHK are lists. Added: areas to avoid, around a price, floor, building age, and near a metro, station, hospital, school, beach, office, shopping or park.
**Why:** "2 or 3 BHK", "Bandra or Worli" and "not in Worli" are ordinary requests that single values could not express.
**Trade-off:** A slightly longer prompt, so slightly fewer messages a minute on the free tier.

## D-021: Check the AI's reading in code
**Decision:** After Groq reads a message, code confirms that named places were kept, that "around" and "budget" were not mixed up, and that something was understood.
**Why:** A dropped filter looks like a correct answer, so the buyer would not know. Prompt changes alone did not stop it.
**Rejected:** Asking a second model to check every message (doubles the requests).
**Trade-off:** Only places, rough budgets and completely empty readings are checked, not every filter.
