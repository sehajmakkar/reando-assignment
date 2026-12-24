# Challenges

## Encountered

### C-001: MagicBricks could not be opened (24 Dec 2026)
**What happened:** Opening MagicBricks through Claude in Chrome returned "Claude cannot access this site", with an instruction not to browse it another way. No listings or images were collected.
**Cause:** A restriction on the assistant's browser tools. We never reached the site, so this says nothing about MagicBricks' own bot protection.
**Response:** Did not work around it with a script or another browser. The data source is now an open decision (D-003).
**Status:** Resolved. Using labelled sample listings.

### C-002: Groq limits are low (24 Dec 2026)
**What happened:** Groq's published table shows 10 requests a minute, 100 a day and 8K tokens a minute per model.
**Risk:** A demo could hit the limit partway through.
**Response:** One call per message, only on-screen homes sent, a second model as fallback, and a clear "please wait" message (D-005).
**Status:** Designed for, not yet tested.

### C-003: Sarvam rejected the API key (24 Dec 2026)
**What happened:** The first live test returned 403 `invalid_api_key_error`. Groq and Cartesia both returned 200.
**Response:** Voice input waits for a working key. Text chat does not depend on it.
**Status:** Resolved. A corrected key transcribed a test clip successfully.

## Expected

| Challenge | Planned handling |
|---|---|
| "Large bathrooms" is vague, and listings often give only a bathroom count | Use bathroom size where present; otherwise use the count and say so |
| "400 sq ft" rarely matches exactly | Treat a single number as roughly plus or minus 15%, and say so |
| Carpet, built-up and super built-up areas differ | Store the area type and compare like with like |
| "The second one" or "compare the first two" | Number the cards and send those numbers to the model |
| Lakh, crore and "2 cr" | Convert to rupees in the filters, display in lakh or crore |
| Sharing the microphone with a video call | Test before the demo; keep text as the backup |
