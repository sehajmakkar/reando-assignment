# Challenges

## Encountered

### C-001: MagicBricks could not be opened (24 Dec 2026)
**What happened:** Opening MagicBricks through Claude in Chrome returned "Claude cannot access this site", with an instruction not to browse it another way. No listings or images were collected.
**Cause:** A restriction on the assistant's browser tools. We never reached the site, so this says nothing about MagicBricks' own bot protection.
**Response:** Did not work around it with a script or another browser. The data source became a decision of its own (D-003).
**Status:** Resolved. Using labelled sample listings.

### C-002: Groq limits are low (24 Dec 2026)
**What happened:** Groq's published table shows 10 requests a minute, 100 a day and 8K tokens a minute per model.
**Risk:** A demo could hit the limit partway through.
**Response:** One call per message, only on-screen homes sent, a second model as fallback, and a clear "please wait" message (D-005).
**Measured:** One message uses about 1,850 tokens, so each model handles about 4 a minute. In testing the first model hit its limit and the second answered without the user noticing.
**Status:** Handled for a demo. Leave a few seconds between questions.

### C-003: Sarvam rejected the API key (24 Dec 2026)
**What happened:** The first live test returned 403 `invalid_api_key_error`. Groq and Cartesia both returned 200.
**Response:** Voice input waits for a working key. Text chat does not depend on it.
**Status:** Resolved. A corrected key transcribed a test clip successfully.

### C-004: Strict JSON was still rejected once (24 Dec 2026)
**What happened:** GPT-OSS 120B returned `null` for `sort`, a field that did not allow it. Groq answered 400 and the backup model took over.
**Cause:** `sort` was the only "not specified" field without a null option.
**Response:** `sort` now accepts null.
**Status:** Resolved. Not seen again in the next three questions.

### C-005: The assistant contradicted itself (24 Dec 2026)
**What happened:** After filtering by sea view it added "The listings don't cover: sea view".
**Cause:** The model listed a request as uncovered although it had already set the filter.
**Response:** Tightened the prompt, and code now removes anything the filters already handle.
**Status:** Resolved.

### C-006: "Show me all 7" still showed 4 (24 Dec 2026)
**Cause:** A limit of 4 was fixed in code, so the request had no effect.
**Response:** The model now passes on how many homes the buyer wants, up to 12.
**Status:** Resolved.

### C-007: Reviewer questions found three misreadings (24 Dec 2026)
| Question | What went wrong | Fix |
|---|---|---|
| "Compare homes in Juhu and Powai" | Asked the buyer to search first | Searches both areas, then compares |
| "Budget 2.5 crore" | Read as around 2.5 crore, hiding cheaper homes | A budget is always a maximum |
| "Forget that, show me 3 BHKs in Pune" | Kept the old budget | Code clears the old filters, so it does not depend on the model |

**Status:** Resolved. Each one is now a test in `tests/reviewer.mjs`.

### C-008: The AI sometimes drops part of a request (24 Dec 2026)
**What happened:** "Above the 10th floor, less than 5 years old" returned all 24 homes, as if nothing had been asked. The same question worked in an earlier run.
**Cause:** The smaller backup model, used when the main one is rate limited, returned no filters.
**Response:** `lib/guard.ts` checks the reading in code. It puts back any area or city that was named but missed. If nothing was understood, the other model is tried, and then the buyer is asked to rephrase instead of being shown everything. The backup model also gets more reasoning effort.
**Limit:** If the model drops only a floor or age limit but keeps other filters, code does not notice. The reply always repeats the filters it used, so the buyer can see what was applied.
**Status:** Reduced, not eliminated. A paid Groq tier would keep traffic on the main model.

## Anticipated in the design

| Challenge | How it is handled |
|---|---|
| "Large bathrooms" is vague, and listings often give only a bathroom count | Use bathroom size where present; otherwise use the count and say so |
| "400 sq ft" rarely matches exactly | Treat a single number as roughly plus or minus 15%, and say so |
| Carpet, built-up and super built-up areas differ | Store the area type and compare like with like |
| "The second one" or "compare the first two" | Number the cards and send those numbers to the model |
| Lakh, crore and "2 cr" | Convert to rupees in the filters, display in lakh or crore |
| Sharing the microphone with a video call | Test before the demo; keep text as the backup |
