import { describe, it, expect } from "vitest";
import { whatsappUrl } from "@/lib/whatsapp";
import { formatIndicativePrice } from "@/lib/price";

describe("whatsappUrl", () => {
  it("normalises the number and URL-encodes the message", () => {
    const msg = 'Hi "Hill View" & co? 100%';
    const url = whatsappUrl("+91 98765-43210", msg)!;
    expect(url.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(url).toContain(encodeURIComponent(msg));
    expect(url).not.toContain(" ");
  });
  it("returns null for numbers that cannot be dialled", () => {
    expect(whatsappUrl("12345", "x")).toBeNull();
    expect(whatsappUrl("", "x")).toBeNull();
    expect(whatsappUrl("+1234567890123456789", "x")).toBeNull();
  });
});

describe("formatIndicativePrice", () => {
  it("labels prices as indicative with their basis", () => {
    expect(formatIndicativePrice("2500.00", "PER_NIGHT")).toBe("From ₹2,500 per night (indicative)");
    expect(formatIndicativePrice(1200, "PER_KM")).toBe("From ₹1,200 per km (indicative)");
  });
  it("shows nothing when the provider gave no price", () => {
    expect(formatIndicativePrice(null, null)).toBeNull();
    expect(formatIndicativePrice("100", null)).toBeNull();
  });
});
