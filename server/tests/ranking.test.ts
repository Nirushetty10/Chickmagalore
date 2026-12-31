import { describe, expect, it } from "vitest";
import { byScore, placeQuality, similarPlaceScore, stayNearScore, stayQuality } from "../src/modules/places/ranking.js";

const now = Date.parse("2026-12-31");

describe("recommendation scores", () => {
  it("ranks places by stored quality, giving unknowns nothing", () => {
    expect(placeQuality({ tags: [] }, now)).toBe(0);
    expect(placeQuality({ tags: [], featured: true, lastVerifiedAt: new Date("2026-12-01"), imageUrl: "x", visitMinutes: 60, openingTime: "09:00" }, now)).toBe(100);
  });
  it("prefers similar and close places", () => {
    const here = { tags: ["waterfalls"] };
    expect(similarPlaceScore(here, { tags: ["waterfalls"] }, 3)).toBeGreaterThan(similarPlaceScore(here, { tags: ["temples"] }, 3));
    expect(similarPlaceScore(here, { tags: [] }, 3)).toBeGreaterThan(similarPlaceScore(here, { tags: [] }, 25));
  });
  it("ranks stays by closeness and verification, with a stable tie break", () => {
    expect(stayQuality({ verifiedAt: new Date(), priceFrom: 1 })).toBe(55);
    expect(stayNearScore({ verifiedAt: new Date() }, 2)).toBeGreaterThan(stayNearScore({}, 2));
    expect(byScore([{ name: "B" }, { name: "A" }], () => 1).map((x) => x.name)).toEqual(["A", "B"]);
  });
});
