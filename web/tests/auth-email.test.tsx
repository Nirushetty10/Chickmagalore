import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AxiosError, AxiosHeaders } from "axios";
import { deliveryNote } from "@/features/auth/emailMode";
import { forgotSchema, resetSchema } from "@/schemas/auth";
import { ForgotPasswordForm } from "@/features/auth/ForgotPasswordForm";
import { ResetPasswordForm } from "@/features/auth/ResetPasswordForm";
import { VerifyEmail } from "@/features/auth/VerifyEmail";

// A plain function (not vi.fn) so rejected promises are not tracked as unhandled by the spy.
const net = vi.hoisted(() => ({ calls: [] as { method: string; args: unknown[] }[], mode: "live" as "none" | "console" | "live", impl: (async () => ({ data: {} })) as (m: string, ...a: unknown[]) => Promise<unknown> }));
vi.mock("@/services/api", async (orig) => ({
  ...(await orig<typeof import("@/services/api")>()),
  api: Object.fromEntries(["get", "post", "put", "patch", "delete"].map((m) => [m, (...a: unknown[]) => {
    if (m === "get" && a[0] === "/features") return Promise.resolve({ data: { emailDelivery: net.mode } });
    net.calls.push({ method: m, args: a });
    return net.impl(m, ...a);
  }])),
}));
const query = vi.hoisted(() => ({ value: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(query.value), useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("next/link", () => ({ default: ({ href, children, ...p }: { href: string; children: React.ReactNode }) => <a href={href} {...p}>{children}</a> }));
const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/features/auth/useAuth", () => ({ useAuth: () => ({ user: auth.user, isLoading: null }) }));

const wrap = (ui: React.ReactElement) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{ui}</QueryClientProvider>);
const apiError = (status: number, code: string, message: string) => new AxiosError("fail", "ERR", undefined, undefined, { status, statusText: "", headers: {}, config: { headers: new AxiosHeaders() }, data: { error: { code, message, requestId: "r" } } });

beforeEach(() => { net.calls = []; net.mode = "live"; net.impl = async () => ({ data: {} }); query.value = ""; auth.user = null; });

describe("delivery notes", () => {
  it("warns whenever email would not really be delivered", () => {
    expect(deliveryNote("live")).toBeUndefined();
    expect(deliveryNote(undefined)).toBeUndefined();
    expect(deliveryNote("none")).toMatch(/isn't set up/);
    expect(deliveryNote("console")).toMatch(/printed in the server console/);
  });
});

describe("schemas", () => {
  it("validates forgot and reset forms", () => {
    expect(forgotSchema.safeParse({ email: "nope" }).success).toBe(false);
    expect(forgotSchema.safeParse({ email: "a@example.com" }).success).toBe(true);
    expect(resetSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(false);
    expect(resetSchema.safeParse({ password: "long-enough-pw", confirm: "different-pw1" }).success).toBe(false);
    expect(resetSchema.safeParse({ password: "long-enough-pw", confirm: "long-enough-pw" }).success).toBe(true);
  });
});

describe("ForgotPasswordForm", () => {
  it("validates, then shows a generic confirmation that does not reveal whether the account exists", async () => {
    wrap(<ForgotPasswordForm />);
    await userEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(net.calls).toHaveLength(0);
    await userEvent.type(screen.getByLabelText("Email address"), "a@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText("Check your email")).toBeInTheDocument();
    expect(net.calls[0]).toMatchObject({ method: "post", args: ["/auth/forgot-password", { email: "a@example.com" }] });
    expect(screen.getByText(/If an account exists/)).toBeInTheDocument();
  });

  it("is upfront when this site cannot send email", async () => {
    net.mode = "none";
    wrap(<ForgotPasswordForm />);
    expect(await screen.findByText(/Email delivery isn't set up/)).toBeInTheDocument();
  });
});

describe("ResetPasswordForm", () => {
  it("explains a link with no code and offers a new one", () => {
    wrap(<ResetPasswordForm />);
    expect(screen.getByText(/missing its reset code/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
  });

  it("checks the two passwords match before calling the API", async () => {
    query.value = "token=abc123";
    wrap(<ResetPasswordForm />);
    await userEvent.type(screen.getByLabelText("New password"), "long-enough-pw");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "something-else-1");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText("The passwords don't match")).toBeInTheDocument();
    expect(net.calls).toHaveLength(0);
  });

  it("sends the token and new password, then points to sign in", async () => {
    query.value = "token=abc123";
    wrap(<ResetPasswordForm />);
    await userEvent.type(screen.getByLabelText("New password"), "long-enough-pw");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "long-enough-pw");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByText(/password has been changed/)).toBeInTheDocument();
    expect(net.calls[0]!.args).toEqual(["/auth/reset-password", { token: "abc123", password: "long-enough-pw" }]);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
  });

  it("shows the server's message for an expired link", async () => {
    query.value = "token=old";
    net.impl = async () => { throw apiError(400, "INVALID_TOKEN", "This link is invalid or has expired. Please request a new one."); };
    wrap(<ResetPasswordForm />);
    await userEvent.type(screen.getByLabelText("New password"), "long-enough-pw");
    await userEvent.type(screen.getByLabelText("Confirm new password"), "long-enough-pw");
    await userEvent.click(screen.getByRole("button", { name: "Change password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("invalid or has expired");
  });
});

describe("VerifyEmail", () => {
  it("verifies the emailed link once and confirms", async () => {
    query.value = "token=tok";
    wrap(<VerifyEmail />);
    expect(await screen.findByText(/email address is verified/)).toBeInTheDocument();
    expect(net.calls.filter((c) => c.args[0] === "/auth/verify-email")).toHaveLength(1);
    expect(net.calls[0]!.args[1]).toEqual({ token: "tok" });
  });

  it("reports a bad or used link instead of pretending it worked", async () => {
    query.value = "token=bad";
    net.impl = async () => { throw apiError(400, "INVALID_TOKEN", "This link is invalid or has expired. Please request a new one."); };
    wrap(<VerifyEmail />);
    expect(await screen.findByRole("alert")).toHaveTextContent("invalid or has expired");
    expect(screen.queryByText(/is verified/)).not.toBeInTheDocument();
  });

  it("after sign-up, names the address and lets the user resend (with the honesty note when email is off)", async () => {
    auth.user = { id: "1", email: "asha@example.com", roles: ["TRAVELER"], emailVerifiedAt: null };
    net.mode = "none";
    net.impl = async () => ({ data: { alreadyVerified: false } });
    wrap(<VerifyEmail />);
    expect(screen.getByText("asha@example.com")).toBeInTheDocument();
    expect(await screen.findByText(/Email delivery isn't set up/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Resend verification email" }));
    await waitFor(() => expect(net.calls[0]!.args[0]).toBe("/auth/resend-verification"));
    expect(await screen.findByText(/new link was created/)).toBeInTheDocument();
  });

  it("does not ask verified users to verify again, and asks visitors to sign in", () => {
    auth.user = { id: "1", email: "a@example.com", roles: ["TRAVELER"], emailVerifiedAt: "2026-01-01" };
    const { unmount } = wrap(<VerifyEmail />);
    expect(screen.getByText("Email Verified")).toBeInTheDocument();
    unmount();
    auth.user = null;
    wrap(<VerifyEmail />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login?next=/verify-email");
  });
});
