import { describe, expect, it, vi } from "vitest";
import { createRoadDistances, type CacheRow } from "../src/modules/distance/road.js";

const from = { lat: 13, lng: 75 };
const to = { lat: 13.1, lng: 75 };
const setup = (fetcher: ReturnType<typeof vi.fn>, apiKey: string | undefined = "key") => {
  const store: CacheRow[] = [];
  const get = createRoadDistances({ apiKey, fetcher: fetcher as unknown as typeof fetch, read: async (_f, keys) => store.filter((r) => keys.includes(r.toKey)), write: async (_f, rows) => void store.push(...rows) });
  return { get, store };
};
const ok = () => vi.fn(async () => new Response(JSON.stringify({ distances: [[15.44]], durations: [[1800]] })));

describe("road distances", () => {
  it("asks once, then uses the cache", async () => {
    const fetcher = ok();
    const { get } = setup(fetcher);
    expect(await get(from, [to])).toEqual([{ km: 15.4, minutes: 30, straightLine: false }]);
    await get(from, [to]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("falls back to a straight line with no drive time on failure, and caches nothing", async () => {
    const { get, store } = setup(vi.fn(async () => { throw new Error("down"); }));
    const [d] = await get(from, [to]);
    expect(d).toMatchObject({ minutes: null, straightLine: true });
    expect(d!.km).toBeCloseTo(11.1, 1);
    expect(store).toHaveLength(0);
  });
  it("stops calling after the limit is reached", async () => {
    const fetcher = vi.fn(async () => new Response("", { status: 429 }));
    const { get } = setup(fetcher);
    await get(from, [to]);
    await get(from, [to]);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("never calls without a key", async () => {
    const fetcher = ok();
    await setup(fetcher, "").get.call(null, from, [to]);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
