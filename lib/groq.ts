import "server-only";
import { AMENITIES, CITIES, TAGS, type Filters } from "./search";

/** The second model has its own rate limit, so it is a useful fallback. */
const MODELS = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];

export type Interpretation = {
  intent: "search" | "compare" | "question" | "other";
  filters: Filters;
  homes: number[];
  showCount: number | null;
  compareResults: boolean;
  answer: string;
  notInData: string[];
};

export class BusyError extends Error {}

const int = { type: ["integer", "null"] };
const text = { type: ["string", "null"] };
const object = (properties: Record<string, unknown>) => ({
  type: "object",
  additionalProperties: false,
  required: Object.keys(properties),
  properties,
});

const schema = object({
  intent: { type: "string", enum: ["search", "compare", "question", "other"] },
  filters: object({
    city: text,
    locality: text,
    minPrice: int,
    maxPrice: int,
    approxArea: int,
    minArea: int,
    maxArea: int,
    bedrooms: int,
    minBathrooms: int,
    minBalconies: int,
    minParking: int,
    view: { type: ["string", "null"], enum: ["sea", "lake", "garden", "city", null] },
    furnishing: { type: ["string", "null"], enum: ["Furnished", "Semi-furnished", "Unfurnished", null] },
    amenities: { type: "array", items: { type: "string", enum: AMENITIES } },
    preferences: { type: "array", items: { type: "string", enum: TAGS } },
    largeBathrooms: { type: "boolean" },
    sort: { type: ["string", "null"], enum: ["price_low", "price_high", "area_high", null] },
  }),
  homes: { type: "array", items: { type: "integer" } },
  showCount: int,
  compareResults: { type: "boolean" },
  answer: { type: "string" },
  notInData: { type: "array", items: { type: "string" } },
});

const SYSTEM = `You help people find homes to buy in India. Read the latest message and return JSON.

intent
- search: find homes, or change the current search ("only under 2 crore").
- compare: put homes on screen side by side.
- question: anything about the homes on screen, including which one suits someone best.
- other: greetings, unclear requests, unrelated topics.

filters
- Return the complete filters after this message. For a follow-up, start from CURRENT FILTERS and change only what was asked. For a fresh search, start empty.
- Set only what the user stated. Otherwise use null, [] or false.
- Prices are whole rupees: 1 lakh = 100000, 1 crore = 10000000.
- One area figure ("400 sq ft") goes in approxArea. Use minArea or maxArea only for "at least" or "under".
- Studio or 1 RK is bedrooms 0. "Balcony" means minBalconies 1.
- Large or spacious bathrooms: largeBathrooms true, and leave minBathrooms null.
- Cities available: ${CITIES.join(", ")}. If the user names another city, still put it in city.
- preferences are wishes, matched by meaning: "peaceful for my parents" gives quiet and senior-friendly.
- notInData: only requests that NO filter, amenity or preference can express, such as vastu or pet rules. Usually [].

homes: numbers of the on-screen homes the user means, [] if none. "The first two" is [1, 2]. "These" means LAST COMPARED if there are any, otherwise all of them.
showCount: how many results the user wants to see. "Show all" or "show more" is intent search with the CURRENT FILTERS unchanged and showCount 12. "Show me 6" is 6. Otherwise null.
compareResults: true when one message asks to both find and compare.

answer
- For question and other only. Otherwise "".
- Use only facts in HOMES ON SCREEN. If a fact is missing, say it is not listed. Never guess.
- Name homes by title and area. For a recommendation, pick one, give the reasons and one drawback.
- At most 3 short sentences of plain text, no markdown, in the user's language.
- For other: say briefly what you can do, or ask one clarifying question.`;

async function callModel(model: string, messages: { role: string; content: string }[]) {
  return fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(15000),
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
      reasoning_effort: "low",
      max_completion_tokens: 1200,
      response_format: { type: "json_schema", json_schema: { name: "interpretation", strict: true, schema } },
    }),
  });
}

export async function interpret(message: string, context: string): Promise<Interpretation> {
  const messages = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `${context}\n\nLATEST MESSAGE\n${message}` },
  ];
  let limited = false;
  for (const model of MODELS) {
    try {
      const res = await callModel(model, messages);
      if (res.ok) {
        const body = await res.json();
        return JSON.parse(body.choices[0].message.content) as Interpretation;
      }
      limited ||= res.status === 429;
      console.error(`Groq ${model} returned ${res.status}:`, (await res.text()).slice(0, 300));
    } catch (error) {
      console.error(`Groq ${model} failed:`, error);
    }
  }
  throw limited ? new BusyError() : new Error("No Groq model answered");
}
