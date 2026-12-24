import { listings } from "./listings";
import type { Filters } from "./search";

export const NO_FILTERS: Filters = {
  cities: [], localities: [], excludeLocalities: [], minPrice: null, maxPrice: null, approxPrice: null,
  approxArea: null, minArea: null, maxArea: null, bedrooms: [], minBathrooms: null, minBalconies: null,
  minParking: null, minFloor: null, maxFloor: null, maxAge: null, view: null, furnishing: null,
  amenities: [], near: [], preferences: [], largeBathrooms: false, sort: null,
};

/**
 * Checks on what the model understood. Language models sometimes drop part of a
 * request without saying so, and a buyer would not notice a missing filter.
 */

const has = (text: string, name: string) => new RegExp(`\\b${name}\\b`, "i").test(text);

/** "Bandra West" is usually just called "Bandra". */
const shortName = (locality: string) => locality.replace(/ (East|West)$/, "");

const LOCALITIES = [...new Set(listings.map((l) => shortName(l.locality)))];
const CITIES = [...new Set(listings.map((l) => l.city))].sort((a, b) => b.length - a.length);

export const localitiesIn = (message: string) => LOCALITIES.filter((name) => has(message, name));

function citiesIn(message: string) {
  // Longest first and removed once found, so "Navi Mumbai" is not also read as "Mumbai".
  let rest = message;
  return CITIES.filter((city) => {
    if (!has(rest, city)) return false;
    rest = rest.replace(new RegExp(`\\b${city}\\b`, "gi"), " ");
    return true;
  });
}

/** Adds any area or city that the buyer named and the model left out. */
export function restorePlaces(message: string, f: Filters): Filters {
  const known = [...f.localities, ...f.excludeLocalities, ...f.cities].join(" ").toLowerCase();
  const missing = (names: string[]) => names.filter((n) => !known.includes(n.toLowerCase()));
  return {
    ...f,
    localities: [...f.localities, ...missing(localitiesIn(message))],
    cities: [...f.cities, ...missing(citiesIn(message))],
  };
}

const PRICE = String.raw`(?:rs\.?|inr|₹)?\s*[\d.]+\s*(?:cr|crores?|lakhs?|lacs?)\b`;
const NAMES_PRICE = new RegExp(PRICE, "i");
const ROUGH_PRICE = new RegExp(String.raw`(?:around|about|roughly|approx(?:imately)?\.?|nearly|lagbhag|kareeb|karib|~)\s*${PRICE}`, "i");

/** "Around 2 crore" is a range and "budget 2 crore" is a maximum. The model mixes them up. */
export function settleBudget(message: string, f: Filters): Filters {
  if (!NAMES_PRICE.test(message)) return f;
  if (ROUGH_PRICE.test(message)) {
    return f.approxPrice === null && f.maxPrice !== null ? { ...f, approxPrice: f.maxPrice, maxPrice: null, minPrice: null } : f;
  }
  return f.approxPrice !== null ? { ...f, maxPrice: f.maxPrice ?? f.approxPrice, approxPrice: null } : f;
}

/** True when nothing at all was understood from the message. */
export const isEmpty = (f: Filters) =>
  Object.values(f).every((v) => v === null || v === false || (Array.isArray(v) && v.length === 0));

/** Requests where having no filters is correct. */
export const wantsEverything = (message: string) => /\b(all|every(thing)?|any(thing)?|show more|how many|do you have|listings)\b/i.test(message);
