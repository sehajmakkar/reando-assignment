import { formatBedrooms, formatPrice, listings, viewLabel, type Listing, type View } from "./listings";

export const TAGS = [...new Set(listings.flatMap((l) => l.tags))].sort();
export const AMENITIES = [...new Set(listings.flatMap((l) => l.amenities))].sort();
export const CITIES = [...new Set(listings.map((l) => l.city))];

/** What counts as each kind of place in a listing's "nearby" text. */
const PLACES = {
  metro: /metro/i,
  "railway station": /station/i,
  hospital: /hospital|clinic/i,
  school: /school/i,
  beach: /beach|sea face|promenade/i,
  office: /offices|infotech|seepz|mindspace|nesco|itpl/i,
  shopping: /mall|palladium|market|causeway/i,
  park: /shivaji park|garden|hills/i,
};
export type Place = keyof typeof PLACES;
export const PLACE_NAMES = Object.keys(PLACES) as Place[];

export type Filters = {
  /** Any of these. Empty means anywhere. */
  cities: string[];
  localities: string[];
  excludeLocalities: string[];
  minPrice: number | null;
  maxPrice: number | null;
  approxPrice: number | null;
  approxArea: number | null;
  minArea: number | null;
  maxArea: number | null;
  /** Any of these, so "2 or 3 BHK" is [2, 3]. */
  bedrooms: number[];
  minBathrooms: number | null;
  minBalconies: number | null;
  minParking: number | null;
  minFloor: number | null;
  maxFloor: number | null;
  maxAge: number | null;
  view: View | null;
  furnishing: "Furnished" | "Semi-furnished" | "Unfurnished" | null;
  amenities: string[];
  near: Place[];
  preferences: string[];
  largeBathrooms: boolean;
  sort: "price_low" | "price_high" | "area_high" | "price_per_sqft" | null;
};

export type Match = { listing: Listing; misses: string[] };
export type SearchResult = { matches: Match[]; total: number; exact: boolean; text: string };

const DEFAULT_SHOWN = 4;
/** Homes on screen are sent to the model, so this also protects the token limit. */
export const MAX_SHOWN = 12;
/** A single figure such as "400 sq ft" is read as roughly this much either way. */
const TOLERANCE = 0.15;

const SORT_TEXT = {
  price_low: "Cheapest first",
  price_high: "Most expensive first",
  area_high: "Largest first",
  price_per_sqft: "Lowest price per sq ft first",
};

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

/** Exact limits win over an approximate figure. */
function range(min: number | null, max: number | null, approx: number | null) {
  if (min !== null || max !== null || !approx) return [min, max];
  return [approx * (1 - TOLERANCE), approx * (1 + TOLERANCE)];
}

/** Each unmet requirement, with a penalty used to rank the closest homes. */
function unmet(l: Listing, f: Filters) {
  const out: { text: string; penalty: number }[] = [];
  const miss = (text: string, penalty: number) => out.push({ text, penalty });

  if (f.cities.length && !f.cities.some((c) => l.city === knownCity(c))) miss(`In ${l.city}`, 10);
  if (f.localities.length && !f.localities.some((x) => sameText(l.locality, x)))
    miss(`In ${l.locality}, not ${f.localities.join(" or ")}`, 1.5);
  if (f.excludeLocalities.some((x) => sameText(l.locality, x))) miss(`In ${l.locality}, which you ruled out`, 20);

  const [minPrice, maxPrice] = range(f.minPrice, f.maxPrice, f.approxPrice);
  if (maxPrice !== null && l.price > maxPrice)
    miss(`${formatPrice(l.price - maxPrice)} over budget`, 1 + (4 * (l.price - maxPrice)) / maxPrice);
  if (minPrice !== null && l.price < minPrice) miss(`Below ${formatPrice(minPrice)}`, 1);

  const [min, max] = range(f.minArea, f.maxArea, f.approxArea);
  if (min !== null && l.areaSqft < min) miss(`Smaller: ${sqft(l.areaSqft)}`, 1 + (4 * (min - l.areaSqft)) / min);
  if (max !== null && l.areaSqft > max) miss(`Larger: ${sqft(l.areaSqft)}`, 1 + (4 * (l.areaSqft - max)) / max);

  if (f.bedrooms.length && !f.bedrooms.includes(l.bedrooms))
    miss(
      `${formatBedrooms(l.bedrooms)}, not ${f.bedrooms.map(formatBedrooms).join(" or ")}`,
      2 * Math.min(...f.bedrooms.map((b) => Math.abs(l.bedrooms - b))),
    );
  if (f.minBathrooms !== null && l.bathrooms < f.minBathrooms) miss(`Only ${plural(l.bathrooms, "bathroom")}`, 1);
  if (f.minBalconies !== null && l.balconies < f.minBalconies)
    miss(l.balconies ? `Only ${plural(l.balconies, "balcony").replace("balconys", "balconies")}` : "No balcony", 1.5);
  if (f.minParking !== null && l.parking < f.minParking) miss(l.parking ? `Only ${l.parking} parking` : "No parking", 1);
  if (f.minFloor !== null && l.floor < f.minFloor) miss(`On floor ${l.floor}`, 1);
  if (f.maxFloor !== null && l.floor > f.maxFloor) miss(`On floor ${l.floor}`, 1);
  if (f.maxAge !== null && l.ageYears > f.maxAge) miss(`${plural(l.ageYears, "year")} old`, 1);
  for (const p of f.near) if (!l.nearby.some((n) => PLACES[p].test(n))) miss(`No ${p} listed nearby`, 1);
  if (f.view && l.view !== f.view) miss(`${viewLabel[l.view]}, not ${viewLabel[f.view].toLowerCase()}`, 2);
  if (f.furnishing && l.furnishing !== f.furnishing) miss(l.furnishing, 0.7);
  for (const a of f.amenities) if (!l.amenities.includes(a)) miss(`No ${a.toLowerCase()}`, 0.7);
  return out;
}

function describe(f: Filters) {
  const p: string[] = [];
  if (f.bedrooms.length) p.push(f.bedrooms.map(formatBedrooms).join(" or "));
  if (f.approxArea) p.push(`about ${sqft(f.approxArea)}`);
  if (f.minArea) p.push(`at least ${sqft(f.minArea)}`);
  if (f.maxArea) p.push(`up to ${sqft(f.maxArea)}`);
  if (f.minPrice) p.push(`from ${formatPrice(f.minPrice)}`);
  if (f.maxPrice) p.push(`up to ${formatPrice(f.maxPrice)}`);
  if (f.approxPrice && !f.minPrice && !f.maxPrice) p.push(`around ${formatPrice(f.approxPrice)}`);
  if (f.view) p.push(viewLabel[f.view].toLowerCase());
  if (f.minBalconies) p.push(f.minBalconies === 1 ? "balcony" : `${f.minBalconies}+ balconies`);
  if (f.minBathrooms) p.push(`${f.minBathrooms}+ bathrooms`);
  if (f.minParking) p.push("parking");
  if (f.minFloor !== null) p.push(`floor ${f.minFloor} or higher`);
  if (f.maxFloor !== null) p.push(`floor ${f.maxFloor} or lower`);
  if (f.maxAge !== null) p.push(`up to ${plural(f.maxAge, "year")} old`);
  if (f.furnishing) p.push(f.furnishing.toLowerCase());
  p.push(...f.amenities.map((a) => a.toLowerCase()));
  if (f.near.length) p.push(`near a ${f.near.join(" and a ")}`);
  const place = [f.localities.join(" or "), f.cities.map((c) => knownCity(c) ?? c).join(" or ")].filter(Boolean).join(", ");
  if (place) p.push(`in ${place}`);
  if (f.excludeLocalities.length) p.push(`not in ${f.excludeLocalities.join(" or ")}`);
  return p.join(", ");
}

/** Drops items the filters already handle, which the model sometimes repeats. */
export function uncovered(items: string[], f: Filters) {
  const handled = [describe(f), ...f.preferences, f.largeBathrooms ? "large spacious big bathrooms" : ""].join(" ").replaceAll("-", " ").toLowerCase();
  return items.filter((item) => !item.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2).every((w) => handled.includes(w)));
}

export function search(f: Filters, showCount: number | null = null): SearchResult {
  const limit = Math.min(Math.max(showCount ?? DEFAULT_SHOWN, 1), MAX_SHOWN);
  const unknownCities = f.cities.filter((c) => !knownCity(c));
  if (unknownCities.length && unknownCities.length === f.cities.length) {
    return { matches: [], total: 0, exact: false, text: `I have no homes in ${unknownCities.join(" or ")}. I can search ${CITIES.join(", ")}.` };
  }
  if (unknownCities.length) {
    const rest = search({ ...f, cities: f.cities.filter((c) => knownCity(c)) }, showCount);
    return { ...rest, text: `I have no homes in ${unknownCities.join(" or ")}. ${rest.text}` };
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
    : f.sort === "price_per_sqft" ? a.listing.price / a.listing.areaSqft - b.listing.price / b.listing.areaSqft
    : b.preference - a.preference;

  const exact = scored.filter((s) => s.misses.length === 0).sort(bySort);
  const wanted = describe(f);
  const strip = ({ listing, misses }: Match) => ({ listing, misses });

  if (exact.length) {
    const shown = exact.slice(0, limit);
    let text = `I found ${plural(exact.length, "home")}${wanted ? `: ${wanted}` : ""}.`;
    if (exact.length > shown.length) text += ` Here are the first ${shown.length}.${limit < MAX_SHOWN ? " Ask me to show all to see more." : ""}`;
    if (f.sort && exact.length > 1) text += ` ${SORT_TEXT[f.sort]}.`;
    if (f.largeBathrooms) {
      const biggest = Math.max(...exact.map((s) => s.listing.largestBathroomSqft ?? 0));
      text += biggest ? ` Largest bathrooms first; the biggest is ${sqft(biggest)}.` : " Bathroom sizes are not listed.";
    }
    if (f.preferences.length && !f.sort) text += ` Ranked by: ${f.preferences.join(", ").replaceAll("-", " ")}.`;
    return { matches: shown.map(strip), total: exact.length, exact: true, text };
  }

  const close = scored
    .filter((s) => !f.cities.length || f.cities.some((c) => s.listing.city === knownCity(c)))
    .filter((s) => !f.excludeLocalities.some((x) => sameText(s.listing.locality, x)))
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
