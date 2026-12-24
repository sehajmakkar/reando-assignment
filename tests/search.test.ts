/** Search rules, tested without the AI. Free and instant: npm test */
import assert from "node:assert/strict";
import { test } from "node:test";
import { isEmpty, localitiesIn, NO_FILTERS, restorePlaces, settleBudget } from "../lib/guard";
import { listings } from "../lib/listings";
import { compare, search, uncovered, type Filters } from "../lib/search";
import { toSpeech } from "../lib/speech";

const none = NO_FILTERS;
const find = (f: Partial<Filters>, show: number | null = 12) => search({ ...none, ...f }, show);
const homes = (f: Partial<Filters>) => find(f).matches.map((m) => m.listing);

test("no filters returns every home, four at a time", () => {
  assert.equal(find({}).total, listings.length);
  assert.equal(find({}, null).matches.length, 4);
});
test("budget is a hard limit", () => {
  const found = homes({ maxPrice: 20_000_000 });
  assert.ok(found.length && found.every((l) => l.price <= 20_000_000));
});
test("one area figure means within 15%", () => {
  const found = homes({ approxArea: 400 });
  assert.ok(found.length && found.every((l) => l.areaSqft >= 340 && l.areaSqft <= 460));
});
test("around a price means within 15%", () => {
  const found = homes({ approxPrice: 20_000_000 });
  assert.ok(found.length && found.every((l) => l.price >= 17_000_000 && l.price <= 23_000_000));
});
test("several sizes and several areas are either-or", () => {
  assert.ok(homes({ bedrooms: [2, 3] }).every((l) => l.bedrooms === 2 || l.bedrooms === 3));
  assert.deepEqual([...new Set(homes({ localities: ["Bandra", "Worli"] }).map((l) => l.locality))].sort(), ["Bandra West", "Worli"]);
});
test("a ruled-out area never appears, even as a close match", () => {
  const result = find({ view: "sea", excludeLocalities: ["Worli"], maxPrice: 1_000_000 });
  assert.equal(result.exact, false);
  assert.ok(result.matches.every((m) => m.listing.locality !== "Worli"));
});
test("Mumbai does not include Navi Mumbai", () => {
  assert.ok(homes({ cities: ["Mumbai"] }).every((l) => l.city === "Mumbai"));
});
test("old city names work", () => {
  assert.equal(homes({ cities: ["Bangalore"] })[0].city, "Bengaluru");
  assert.equal(homes({ cities: ["Delhi"] })[0].city, "New Delhi");
});
test("an unknown city is stated, not replaced", () => {
  assert.equal(find({ cities: ["Chennai"] }).matches.length, 0);
  assert.match(find({ cities: ["Chennai"] }).text, /no homes in Chennai/);
  assert.match(find({ cities: ["Chennai", "Pune"] }).text, /no homes in Chennai.*Pune/);
});
test("near a metro checks the nearby places", () => {
  const found = homes({ near: ["metro"] });
  assert.ok(found.length && found.every((l) => l.nearby.some((n) => /metro/i.test(n))));
});
test("floor and age limits", () => {
  assert.ok(homes({ minFloor: 10 }).every((l) => l.floor >= 10));
  assert.ok(homes({ maxAge: 5 }).every((l) => l.ageYears <= 5));
});
test("sorting", () => {
  const prices = homes({ sort: "price_low" }).map((l) => l.price);
  assert.deepEqual(prices, [...prices].sort((a, b) => a - b));
  assert.equal(prices[0], Math.min(...listings.map((l) => l.price)));
});
test("large bathrooms come first", () => {
  assert.equal(homes({ approxArea: 200, largeBathrooms: true })[0].id, "S12");
});
test("close matches say what each home misses", () => {
  const result = find({ cities: ["Mumbai"], localities: ["Bandra"], bedrooms: [3], view: "sea", maxPrice: 10_000_000 });
  assert.equal(result.exact, false);
  assert.ok(result.matches.every((m) => m.misses.length > 0));
});
test("comparison marks the cheapest home and skips ties", () => {
  const rows = compare([listings[0], listings[2]]);
  assert.deepEqual(rows.find((r) => r.label === "Price")?.best, [1]);
  assert.deepEqual(rows.find((r) => r.label === "Bathrooms")?.best, []);
});
test("handled requests are not reported as uncovered", () => {
  assert.deepEqual(uncovered(["sea view", "vastu"], { ...none, view: "sea" }), ["vastu"]);
});
test("prices are read aloud naturally", () => {
  assert.equal(toSpeech("₹1.95 Cr for 400 sq ft"), "1.95 crore rupees for 400 square feet");
});
test("a place the model dropped is put back", () => {
  assert.deepEqual(restorePlaces("mujhe andheri mein 1 bhk chahiye", none).localities, ["Andheri"]);
  assert.deepEqual(restorePlaces("2 BHK in Navi Mumbai", none).cities, ["Navi Mumbai"]);
});
test("a place the model handled is not added twice", () => {
  const f = restorePlaces("sea view in Mumbai but not in Worli", { ...none, cities: ["Mumbai"], excludeLocalities: ["Worli"] });
  assert.deepEqual([f.localities, f.cities], [[], ["Mumbai"]]);
});
test("names inside other words are ignored", () => {
  assert.deepEqual(localitiesIn("a colabarated kitchen"), []);
});
test("an empty reading is recognised", () => {
  assert.equal(isEmpty(none), true);
  assert.equal(isEmpty({ ...none, minFloor: 10 }), false);
});
test("around is a range, a budget is a maximum", () => {
  const max = { ...none, maxPrice: 20_000_000 };
  const about = { ...none, approxPrice: 20_000_000 };
  assert.equal(settleBudget("something around 2 crore", max).approxPrice, 20_000_000);
  assert.equal(settleBudget("something around 2 crore", max).maxPrice, null);
  assert.equal(settleBudget("budget 2 crore", about).maxPrice, 20_000_000);
  assert.equal(settleBudget("budget 2 crore", about).approxPrice, null);
  assert.deepEqual(settleBudget("with a sea view", about), about);
  assert.deepEqual(settleBudget("about 400 sq ft under 2 cr", max), max);
});
test("metro and railway station are separate", () => {
  assert.ok(homes({ near: ["railway station"] }).every((l) => l.nearby.some((n) => /station/i.test(n))));
});
