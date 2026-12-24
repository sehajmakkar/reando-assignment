import type { ChatReply, ChatRequest } from "@/lib/chat";
import { BusyError, interpret } from "@/lib/groq";
import { isEmpty, localitiesIn, NO_FILTERS, restorePlaces, settleBudget, wantsEverything } from "@/lib/guard";
import { formatBedrooms, formatPrice, listings, viewLabel, type Listing } from "@/lib/listings";
import { compare, MAX_SHOWN, search, uncovered } from "@/lib/search";

/** More columns than this do not fit in the chat. */
const MAX_COMPARED = 4;

/** "Forget that" must clear the old filters for certain, so it is not left to the model. */
const STARTS_OVER = /\b(forget (that|this|it|everything|about)|start (over|again|fresh)|new search|reset|clear (all|the) filters?)\b/i;

const byIds = (ids: unknown): Listing[] =>
  Array.isArray(ids) ? ids.slice(0, MAX_SHOWN).flatMap((id) => listings.find((l) => l.id === id) ?? []) : [];

const factLine = (l: Listing, i: number) =>
  `${i + 1}. ${l.title}, ${l.locality}, ${l.city} | ${formatPrice(l.price)} | ${formatBedrooms(l.bedrooms)} | ` +
  `${l.areaSqft} sq ft ${l.areaType} | ${l.bathrooms} bath, largest ${l.largestBathroomSqft ?? "not listed"} sq ft | ` +
  `${l.balconies} balconies | ${viewLabel[l.view]} | floor ${l.floor}/${l.totalFloors} | ${l.furnishing} | ` +
  `${l.parking} parking | ${l.ageYears} years old | ${l.amenities.join(", ")} | ${l.tags.join(", ")} | near ${l.nearby.join("; ")}`;

export async function POST(request: Request) {
  let body: ChatRequest;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "That request could not be read." }, { status: 400 });
  }
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 500) : "";
  if (!message) return Response.json({ error: "Type a question first." }, { status: 400 });

  const shown = byIds(body.context?.shownIds);
  const compared = byIds(body.context?.comparedIds);
  const startsOver = STARTS_OVER.test(message);
  const previous = startsOver ? null : (body.context?.filters ?? null);
  const history = !startsOver && Array.isArray(body.context?.history) ? body.context.history.slice(-4) : [];

  const context = [
    `HOMES ON SCREEN\n${shown.length ? shown.map(factLine).join("\n") : "none"}`,
    `LAST COMPARED\n${compared.map((l) => shown.indexOf(l) + 1).filter(Boolean).join(", ") || "none"}`,
    `CURRENT FILTERS\n${JSON.stringify(previous).slice(0, 800)}`,
    `RECENT MESSAGES\n${history.map((h) => `${h.role}: ${String(h.text).slice(0, 200)}`).join("\n") || "none"}`,
  ].join("\n\n");

  try {
    const result = await interpret(message, context);
    const keep = { shownIds: shown.map((l) => l.id), comparedIds: compared.map((l) => l.id), filters: previous };
    let reply: ChatReply;

    // Naming a place that is not on screen means finding it first, then comparing.
    const named = localitiesIn(message);
    if (result.intent === "compare" && named.some((n) => !shown.some((l) => l.locality.includes(n)))) {
      result.intent = "search";
      result.compareResults = true;
      result.filters = { ...NO_FILTERS, localities: named };
    }
    if (result.intent === "search") result.filters = settleBudget(message, restorePlaces(message, result.filters));

    if (result.intent === "search" && isEmpty(result.filters) && !wantsEverything(message)) {
      const missing = result.notInData.length ? `The listings don't cover: ${result.notInData.join(", ")}. ` : "";
      reply = { ...keep, text: `${missing}Tell me a city, budget, size or view and I'll search.` };
    } else if (result.intent === "search") {
      const found = search(result.filters, result.showCount);
      const homes = found.matches.map((m) => m.listing);
      const unknown = uncovered(result.notInData, result.filters);
      const missing = unknown.length ? ` The listings don't cover: ${unknown.join(", ")}.` : "";
      const showTable = result.compareResults && homes.length > 1;
      reply = {
        text: found.text + missing,
        matches: found.matches,
        comparison: showTable ? { homes: homes.slice(0, MAX_COMPARED), rows: compare(homes.slice(0, MAX_COMPARED)) } : undefined,
        shownIds: homes.map((l) => l.id),
        comparedIds: showTable ? homes.slice(0, MAX_COMPARED).map((l) => l.id) : [],
        filters: result.filters,
      };
    } else if (result.intent === "compare") {
      const picked = [...new Set(result.homes)].flatMap((n) => shown[n - 1] ?? []);
      const homes = (picked.length ? picked : shown).slice(0, MAX_COMPARED);
      reply =
        homes.length < 2
          ? { ...keep, text: "I need at least two homes to compare. Search first, then say which ones." }
          : {
              ...keep,
              text: `Here are ${homes.map((l) => `${l.title} (${l.locality})`).join(" and ")} side by side.`,
              comparison: { homes, rows: compare(homes) },
              comparedIds: homes.map((l) => l.id),
            };
    } else {
      reply = { ...keep, text: result.answer || "Tell me the city, budget or size you have in mind." };
    }
    return Response.json(reply);
  } catch (error) {
    if (error instanceof BusyError)
      return Response.json({ error: "The free AI limit was reached. Wait a minute, then send it again." }, { status: 429 });
    console.error(error);
    return Response.json({ error: "The AI service did not answer. Send it again." }, { status: 502 });
  }
}
