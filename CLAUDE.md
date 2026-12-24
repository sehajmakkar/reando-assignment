# CLAUDE.md

How to work in this repo. Read this first, then PLAN.md.

## What this is
An AI property companion for real estate marketplaces such as MagicBricks, built as an assignment for Reando (https://reando.in), which sells an AI sales agent to real estate brokers. A buyer types or speaks in everyday language; the companion finds matching homes, compares them in a table and answers questions about them.

## Project files
| File | Purpose | Update it when |
|---|---|---|
| `README.md` | Overview for reviewers | The design, limits or test results change |
| `PLAN.md` | Phases, tasks, what is done | A task starts, finishes or changes |
| `DECISIONS.md` | Each choice, why, and what was rejected | Any technology, design or scope choice is made |
| `CHALLENGES.md` | Problems hit and how they were handled | Something blocks, breaks or surprises us |
| `ARCHITECTURE.md` | How it works now and the production design | The design changes |

Update these in the same change as the code. Never delete a decision: mark it `Superseded by D-xxx`.

## Stack
- Next.js (App Router), TypeScript, Tailwind CSS
- LLM: Groq, `openai/gpt-oss-120b`, falling back to `openai/gpt-oss-20b`
- Speech to text: Sarvam `saaras:v4`
- Text to speech: Cartesia `sonic-3.6`
- Data: `data/listings.json`. Listing images are drawn by `components/PropertyArt.tsx`

## Rules
1. **The model interprets, the code decides.** The LLM turns a message into filters. Our code searches, sorts and builds cards and tables from the data.
2. **Never invent a property fact.** If a field is missing, show "Not listed".
3. **Be honest about the data.** Every listing has a `source`. Never describe sample data as scraped or live.
4. **If nothing matches exactly**, show the closest homes and say which requirement each one misses.
5. **Keys stay on the server.** They live in `.env.local`, are used only in API routes, and never appear in chat, code, logs or commits.
6. **One LLM call per user message** where possible, because of the Groq limits (D-005).
7. **Text must work without voice.** A speech failure never blocks the chat.
8. **No personal data.** Do not store owner or agent names, phone numbers or emails.
9. Start a phase only after the one before it meets its "Done when" line.
10. Commit or push only when Sehaj asks.

## Commits
- Sehaj is the sole author of every commit. Use the Git identity already configured on this machine.
- Claude never co-authors: no `Co-Authored-By` line, no "Generated with" line, no mention of Claude or AI as an author in commits or pull requests.

## Commands
- `npm run dev`: run at http://localhost:3000
- `npm run build`: production build and type check
- `npm test`: search rules, free and instant. Run after every change
- `npm run test:ai`: reviewer questions through Groq, with the app running. Run after changing the prompt; it uses the daily quota
