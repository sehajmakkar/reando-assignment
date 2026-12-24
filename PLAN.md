# Plan

**Goal:** a working demo by 4:20 pm on 24 Dec 2026.
**Status:** Phases 0 to 3 complete and deployed to https://reando-assignment.vercel.app. Next: the work under "After the demo".

## How it works
```
Text ------------------------------+
Mic -> /api/transcribe (Sarvam) ---+--> /api/chat
                                          1. Groq: message -> strict JSON
                                          2. Our code: search or compare listings.json
                                          3. Reply: text + cards or table
                                                |
Speaker <- /api/speak (Cartesia) <- short summary
```

## Phase 0: Agree the approach
- [x] Research Reando
- [x] Check the Groq, Sarvam and Cartesia APIs
- [x] Write CLAUDE.md, DECISIONS.md, CHALLENGES.md and PLAN.md
- [x] Choose the listings source: labelled sample data (D-003)
- [x] Groq key works
- [x] Cartesia key works
- [x] Sarvam key works (C-003)
- [x] Sehaj approves this plan

**Done when:** all boxes are ticked.

## Phase 1: Foundation (about 4 min)
- [x] Create the Next.js app
- [x] Define the listing format: price, area and type, bedrooms, bathrooms, balconies, view, locality, amenities, images, source
- [x] Add 24 sample listings, 17 in Mumbai
- [x] Listings page with property cards

**Done when:** the page shows every listing on localhost.

## Phase 2: Text companion (about 7 min)
- [x] Chat panel beside the listings
- [x] `/api/chat` with Groq and strict JSON
- [x] Search, with closest matches when nothing fits exactly
- [x] Comparison table
- [x] Follow-ups such as "only under 2 crore"
- [x] Rate-limit fallback and clear error messages

**Done when:** test questions 1 to 5 pass. **This is the minimum demo.**

## Phase 3: Voice (about 5 min)
- [x] Mic button and `/api/transcribe`
- [x] Live preview of the words while speaking (D-014)
- [x] `/api/speak` with a checkbox to turn it off
- [x] Typing still works if either service fails

**Done when:** a spoken question gives the right homes and a spoken reply.

## Phase 4: Test and rehearse (whatever remains)
- [x] Run every test question, now automated with `npm test` and `npm run test:ai`
- [ ] Test the mic during a video call
- [ ] Record a backup video

## If time runs short
Drop in this order: spoken replies, mic input, visual polish. Never drop search or comparison.

## Test questions
1. "Find me a 400 sq ft flat in Mumbai with a sea view and a balcony"
2. "Only show ones under 2 crore"
3. "Compare the first two"
4. "Which of these is better for a family?"
5. "Find a 200 sq ft property with large bathrooms" (should explain close matches)
6. The first question again, spoken in Hindi or Hinglish

## After the demo
See the suggested order in ARCHITECTURE.md: listings feed and database, hybrid retrieval, embeddable widget, handover to Reando's broker agent, realtime voice.
