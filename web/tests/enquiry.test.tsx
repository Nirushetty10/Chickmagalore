import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { enquiryFormSchema, enquiryPayload, type EnquiryFormValues } from "@/schemas/enquiry";
import { EnquiryForm } from "@/features/enquiries/EnquiryForm";
import { providerActions } from "@/features/provider/ProviderEnquiryDetail";

// A plain function (not vi.fn) so a rejected promise is never tracked as an unhandled rejection by the spy.
const net = vi.hoisted(() => ({ calls: [] as unknown[][], impl: (async () => ({ data: {} })) as (...a: unknown[]) => Promise<unknown> }));
vi.mock("@/services/api", async (orig) => ({
  ...(await orig<typeof import("@/services/api")>()),
  api: { post: (...a: unknown[]) => { net.calls.push(a); return net.impl(...a); } },
}));

const future = () => new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);
const base: EnquiryFormValues = { travelerName: "Asha", travelerEmail: "asha@example.com", travelerPhone: "", startDate: "", endDate: "", travelerCount: "2", budget: "", message: "Two nights please", consent: true, website: "" };

describe("enquiryFormSchema", () => {
  it("accepts a valid enquiry", () => expect(enquiryFormSchema.safeParse(base).success).toBe(true));
  it("needs consent and at least one contact method", () => {
    expect(enquiryFormSchema.safeParse({ ...base, consent: false }).success).toBe(false);
    expect(enquiryFormSchema.safeParse({ ...base, travelerEmail: "" }).success).toBe(false);
    expect(enquiryFormSchema.safeParse({ ...base, travelerEmail: "", travelerPhone: "+91 98765 43210" }).success).toBe(true);
  });
  it("checks dates, counts and short messages", () => {
    expect(enquiryFormSchema.safeParse({ ...base, startDate: "2020-01-01" }).success).toBe(false);
    expect(enquiryFormSchema.safeParse({ ...base, startDate: future(), endDate: "2020-01-01" }).success).toBe(false);
    expect(enquiryFormSchema.safeParse({ ...base, endDate: future() }).success).toBe(false);
    expect(enquiryFormSchema.safeParse({ ...base, travelerCount: "0" }).success).toBe(false);
    expect(enquiryFormSchema.safeParse({ ...base, message: "hi" }).success).toBe(false);
  });
  it("builds a clean payload", () => {
    expect(enquiryPayload("hill-view", { ...base, travelerEmail: " asha@example.com ", budget: "5000" })).toMatchObject({ listingSlug: "hill-view", travelerEmail: "asha@example.com", travelerPhone: undefined, travelerCount: 2, budget: 5000, consent: true, website: "" });
  });
});

const renderForm = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}><EnquiryForm listingSlug="hill-view" listingName="Hill View" /></QueryClientProvider>);

async function fillValid() {
  await userEvent.type(screen.getByLabelText("Your name"), "Asha");
  await userEvent.type(screen.getByLabelText("Email"), "asha@example.com");
  await userEvent.type(screen.getByLabelText("Message"), "Two nights in December please");
  await userEvent.click(screen.getByRole("checkbox"));
}

describe("EnquiryForm", () => {
  beforeEach(() => { net.calls = []; });

  it("blocks submission until valid and shows what is missing", async () => {
    renderForm();
    await userEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    expect(await screen.findByText("Enter your name")).toBeInTheDocument();
    expect(screen.getByText("Provide an email or a phone number")).toBeInTheDocument();
    expect(screen.getByText("Please agree to share your details with the provider")).toBeInTheDocument();
    expect(net.calls).toHaveLength(0);
  });

  it("sends the enquiry and shows the private link without claiming a booking or a sent email", async () => {
    net.impl = async () => ({ data: { reference: "CHK-ABCD2345", accessToken: "tok123", duplicate: false } });
    renderForm();
    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    expect(await screen.findByRole("status")).toHaveTextContent("CHK-ABCD2345");
    expect(net.calls[0]![0]).toBe("/enquiries");
    expect(net.calls[0]![1]).toMatchObject({ listingSlug: "hill-view", consent: true, website: "" });
    const text = screen.getByRole("status").textContent ?? "";
    expect(text).toMatch(/not a booking/);
    expect(text).not.toMatch(/email (was|has been) sent|booking (is|has been) confirmed/i);
    expect(screen.getByRole("link", { name: "CHK-ABCD2345" })).toHaveAttribute("href", "/enquiries/CHK-ABCD2345?token=tok123");
  });

  it("explains a duplicate without inventing a link", async () => {
    net.impl = async () => ({ data: { reference: "CHK-EXISTING2", duplicate: true } });
    renderForm();
    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    expect(await screen.findByRole("status")).toHaveTextContent("already sent");
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("keeps the honeypot hidden from people and assistive tech", () => {
    renderForm();
    const hp = document.querySelector('input[name="website"]') as HTMLInputElement;
    expect(hp).toBeTruthy();
    expect(hp.getAttribute("aria-hidden")).toBe("true");
    expect(hp.tabIndex).toBe(-1);
  });

  it("shows a server error and re-enables sending", async () => {
    net.impl = async () => {
      throw new AxiosError("fail", "ERR_BAD_RESPONSE", undefined, undefined, {
        status: 429, statusText: "", headers: {}, config: { headers: new AxiosHeaders() },
        data: { error: { code: "RATE_LIMITED", message: "Too many requests. Please try again later.", requestId: "r1" } },
      });
    };
    renderForm();
    await fillValid();
    await userEvent.click(screen.getByRole("button", { name: "Send enquiry" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Too many requests");
    await waitFor(() => expect(screen.getByRole("button", { name: "Send enquiry" })).toBeEnabled());
  });
});

describe("providerActions", () => {
  it("matches the allowed provider moves per status", () => {
    expect(providerActions("NEW")).toEqual({ canMessage: true, canQuote: true, canDecline: true, canComplete: false });
    expect(providerActions("QUOTE_SENT")).toMatchObject({ canQuote: true, canComplete: false });
    expect(providerActions("ACCEPTED")).toEqual({ canMessage: true, canQuote: false, canDecline: false, canComplete: true });
    expect(providerActions("CANCELLED")).toEqual({ canMessage: false, canQuote: false, canDecline: false, canComplete: false });
  });
});
