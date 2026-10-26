import { describe, it, expect } from "vitest";
import { metaDescription, safeJsonLd } from "@/lib/seo";

describe("safeJsonLd", () => {
  it("escapes angle brackets so content cannot close the script tag", () => {
    const out = safeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("<");
    expect(JSON.parse(out).name).toBe("</script><script>alert(1)</script>");
  });
});

describe("metaDescription", () => {
  it("returns undefined for empty input", () => {
    expect(metaDescription(null)).toBeUndefined();
  });
  it("keeps short text and trims long text at a word boundary", () => {
    expect(metaDescription("Short text")).toBe("Short text");
    const long = metaDescription("word ".repeat(100), 50)!;
    expect(long.length).toBeLessThanOrEqual(50);
    expect(long.endsWith("…")).toBe(true);
  });
});
