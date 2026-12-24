import { formatBedrooms, formatPrice, listings, viewLabel, type Listing, type View } from "./listings";

export const TAGS = [...new Set(listings.flatMap((l) => l.tags))].sort();
export const AMENITIES = [...new Set(listings.flatMap((l) => l.amenities))].sort();
export const CITIES = [...new Set(listings.map((l) => l.city))];

export type Filters = {
  city: string | null;
  locality: string | null;
  minPrice: number | null;
  maxPrice: number | null;
  approxArea: number | null;
  minArea: number | null;
  maxArea: number | null;
  bedrooms: number | null;
  minBathrooms: number | null;
  minBalconies: number | null;
  minParking: number | null;
  view: View | null;
  furnishing: "Furnished" | "Semi-furnished" | "Unfurnished" | null;
  amenities: string[];
  preferences: string[];
  largeBathrooms: boolean;
  sort: "price_low" | "price_high" | "area_high" | null;
};

export type Match = { listing: Listing; misses: string[] };
export type SearchResult = { matches: Match[]; total: number; exact: boolean; text: string };

const DEFAULT_SHOWN = 4;
/** Homes on screen are sent to the model, so this also protects the token limit. */
export const MAX_SHOWN = 12;
/** A single figure such as "400 sq ft" is read as roughly this much either way. */
const AREA_TOLERANCE = 0.15;

const sqft = (n: number) => `${n.toLocaleString("en-IN")} sq ft`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const sameText = (a: string, b: string) => {
  const [x, y] = [a.trim().toLowerCase(), b.trim().toLowerCase()];
  return x.includes(y) || y.includes(x);
};

function knownCity(city: string) {
  const c = city.trim().toLowerCase();
  const alias: Record<string, string> = { delhi: "new delhi", bangalore: "bengaluru", bombay: "mumbai" };
  return CITIES.find((x) => x.toLowerCase() === (alias[c] ?? c));
}

/** Each unmet requirement, with a penalty used to rank the closest homes. */
function unmet(l: Listing, f: Filters) {
  const out: { text: string; penalty: number }[] = [];
  const miss = (text: string, penalty: number) => out.push({ text, penalty });

  if (f.city && l.city !== knownCity(f.city)) miss(`In ${l.city}`, 10);
  if (f.locality && !sameText(l.locality, f.locality)) miss(`In ${l.locality}, not ${f.locality}`, 1.5);
  if (f.maxPrice !== null && l.price > f.maxPrice)
    miss(`${formatPrice(l.price - f.maxPrice)} over budget`, 1 + (4 * (l.price - f.maxPrice)) / f.maxPrice);
  if (f.minPrice !== null && l.price < f.minPrice) miss(`Below ${formatPrice(f.minPrice)}`, 1);

  const min = f.minArea ?? (f.approxArea ? f.approxArea * (1 - AREA_TOLERANCE) : null);
  const max = f.maxArea ?? (f.approxArea ? f.approxArea * (1 + AREA_TOLERANCE) : null);
  if (min !== null && l.areaSqft < min) miss(`Smaller: ${sqft(l.areaSqft)}`, 1 + (4 * (min - l.areaSqft)) / min);
  if (max !== null && l.areaSqft > max) miss(`Larger: ${sqft(l.areaSqft)}`, 1 + (4 * (l.areaSqft - max)) / max);

  if (f.bedrooms !== null && l.bedrooms !== f.bedrooms)
    miss(`${formatBedrooms(l.bedrooms)}, not ${formatBedrooms(f.bedrooms)}`, 2 * Math.abs(l.bedrooms - f.bedrooms));
  if (f.minBathrooms !== null && l.bathrooms < f.minBathrooms) miss(`Only ${plural(l.bathrooms, "bathroom")}`, 1);
  if (f.minBalconies !== null && l.balconies < f.minBalconies)
    miss(l.balconies ? `Only ${plural(l.balconies, "balcony").replace("balconys", "balconies")}` : "No balcony", 1.5);
  if (f.minParking !== null && l.parking < f.minParking) miss(l.parking ? `Only ${l.parking} parking` : "No parking", 1);
  if (f.view && l.view !== f.view) miss(`${viewLabel[l.view]}, not ${viewLabel[f.view].toLowerCase()}`, 2);
  if (f.furnishing && l.furnishing !== f.furnishing) miss(l.furnishing, 0.7);
  for (const a of f.amenities) if (!l.amenities.includes(a)) miss(`No ${a.toLowerCase()}`, 0.7);
  return out;
}

function describe(f: Filters) {
  const p: string[] = [];
  if (f.bedrooms !== null) p.push(formatBedrooms(f.bedrooms));
  if (f.approxArea) p.push(`about ${sqft(f.approxArea)}`);
  if (f.minArea) p.push(`at least ${sqft(f.minArea)}`);
  if (f.maxArea) p.push(`up to ${sqft(f.maxArea)}`);
  if (f.minPrice) p.push(`from ${formatPrice(f.minPrice)}`);
  if (f.maxPrice) p.push(`up to ${formatPrice(f.maxPrice)}`);
  if (f.view) p.push(viewLabel[f.view].toLowerCase());
  if (f.minBalconies) p.push(f.minBalconies === 1 ? "balcony" : `${f.minBalconies}+ balconies`);
  if (f.minBathrooms) p.push(`${f.minBathrooms}+ bathrooms`);
  if (f.minParking) p.push("parking");
  if (f.furnishing) p.push(f.furnishing.toLowerCase());
  p.push(...f.amenities.map((a) => a.toLowerCase()));
  const place = [f.locality, f.city].filter(Boolean).join(", ");
  if (place) p.push(`in ${place}`);
  return p.join(", ");
}

/** Drops items the filters already handle, which the model sometimes repeats. */
export function uncovered(items: string[], f: Filters) {
  const handled = [describe(f), ...f.preferences, f.largeBathrooms ? "large spacious big bathrooms" : ""].join(" ").replaceAll("-", " ").toLowerCase();
  return items.filter((item) => !item.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2).every((w) => handled.includes(w)));
}

export function search(f: Filters, showCount: number | null = null): SearchResult {
  const limit = Math.min(Math.max(showCount ?? DEFAULT_SHOWN, 1), MAX_SHOWN);
  if (f.city && !knownCity(f.city)) {
    return { matches: [], total: 0, exact: false, text: `I have no homes in ${f.city}. I can search ${CITIES.join(", ")}.` };
  }

  const scored = listings.map((l) => {
    const misses = unmet(l, f);
    return {
      listing: l,
      misses: misses.map((m) => m.text),
      penalty: misses.reduce((sum, m) => sum + m.penalty, 0),
      preference:
        f.preferences.filter((t) => l.tags.includes(t)).length +
        (f.largeBathrooms ? (l.largestBathroomSqft ?? 0) / 40 : 0),
    };
  });

  const bySort = (a: (typeof scored)[number], b: (typeof scored)[number]) =>
    f.sort === "price_low" ? a.listing.price - b.listing.price
    : f.sort === "price_high" ? b.listing.price - a.listing.price
    : f.sort === "area_high" ? b.listing.areaSqft - a.listing.areaSqft
    : b.preference - a.preference;

  const exact = scored.filter((s) => s.misses.length === 0).sort(bySort);
  const wanted = describe(f);
  const strip = ({ listing, misses }: Match) => ({ listing, misses });

  if (exact.length) {
    const shown = exact.slice(0, limit);
    let text = `I found ${plural(exact.length, "home")}${wanted ? `: ${wanted}` : ""}.`;
    if (exact.length > shown.length) text += ` Here are the first ${shown.length}.${limit < MAX_SHOWN ? " Ask me to show all to see more." : ""}`;
    if (f.largeBathrooms) {
      const biggest = Math.max(...exact.map((s) => s.listing.largestBathroomSqft ?? 0));
      text += biggest ? ` Largest bathrooms first; the biggest is ${sqft(biggest)}.` : " Bathroom sizes are not listed.";
    }
    if (f.preferences.length) text += ` Ranked by: ${f.preferences.join(", ").replaceAll("-", " ")}.`;
    return { matches: shown.map(strip), total: exact.length, exact: true, text };
  }

  const close = scored
    .filter((s) => !f.city || s.listing.city === knownCity(f.city))
    .sort((a, b) => a.penalty - b.penalty || b.preference - a.preference)
    .slice(0, 3);
  return {
    matches: close.map(strip),
    total: 0,
    exact: false,
    text: `Nothing matches everything you asked for (${wanted}). These are the closest, with what each one misses.`,
  };
}

export type ComparisonRow = { label: string; values: string[]; best: number[] };

export function compare(homes: Listing[]): ComparisonRow[] {
  const best = (nums: (number | null)[], pick: "min" | "max") => {
    const known = nums.filter((n): n is number => n !== null);
    if (known.length < 2 || new Set(known).size === 1) return [];
    const target = Math[pick](...known);
    return nums.flatMap((n, i) => (n === target ? [i] : []));
  };
  const row = (label: string, value: (l: Listing) => string, bestOf: number[] = []): ComparisonRow => ({
    label,
    values: homes.map(value),
    best: bestOf,
  });
  const perSqft = homes.map((l) => Math.round(l.price / l.areaSqft));
  return [
    row("Price", (l) => formatPrice(l.price), best(homes.map((l) => l.price), "min")),
    { label: "Price per sq ft", values: perSqft.map((n) => `₹${n.toLocaleString("en-IN")}`), best: best(perSqft, "min") },
    row("Carpet area", (l) => (l.areaType === "carpet" ? sqft(l.areaSqft) : "Not listed"), best(homes.map((l) => l.areaSqft), "max")),
    row("Bedrooms", (l) => formatBedrooms(l.bedrooms)),
    row("Bathrooms", (l) => String(l.bathrooms), best(homes.map((l) => l.bathrooms), "max")),
    row("Largest bathroom", (l) => (l.largestBathroomSqft ? sqft(l.largestBathroomSqft) : "Not listed"), best(homes.map((l) => l.largestBathroomSqft), "max")),
    row("Balconies", (l) => String(l.balconies), best(homes.map((l) => l.balconies), "max")),
    row("View", (l) => viewLabel[l.view]),
    row("Floor", (l) => `${l.floor} of ${l.totalFloors}`),
    row("Furnishing", (l) => l.furnishing),
    row("Parking", (l) => (l.parking ? String(l.parking) : "None"), best(homes.map((l) => l.parking), "max")),
    row("Building age", (l) => plural(l.ageYears, "year"), best(homes.map((l) => l.ageYears), "min")),
    row("Nearby", (l) => l.nearby.join(", ")),
  ];
}
