import { describe, it, expect } from "vitest";
import { safeRedirect } from "@/lib/redirect";

describe("safeRedirect", () => {
  it("allows same-site paths", () => {
    expect(safeRedirect("/my-trips?x=1")).toBe("/my-trips?x=1");
  });
  it("rejects absolute, protocol-relative and backslash URLs", () => {
    for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "", null, undefined]) {
      expect(safeRedirect(bad as string | null | undefined)).toBe("/");
    }
  });
  it("uses the provided fallback", () => {
    expect(safeRedirect("http://x", "/home")).toBe("/home");
  });
});
