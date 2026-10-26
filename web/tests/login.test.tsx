import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { LoginForm } from "@/features/auth/LoginForm";

const replace = vi.fn();
let nextParam: string | null = null;
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
  useSearchParams: () => ({ get: () => nextParam }),
}));

const mutate = vi.fn();
const login = { mutate, isPending: false, isError: false, error: null as unknown };
vi.mock("@/features/auth/useAuth", () => ({ useAuth: () => ({ login }) }));

beforeEach(() => {
  vi.clearAllMocks();
  nextParam = null;
  login.isError = false;
  login.isPending = false;
});

describe("LoginForm", () => {
  it("validates before calling the API", async () => {
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "not-an-email");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Enter a valid email address")).toBeInTheDocument();
    expect(screen.getByText("Enter your password")).toBeInTheDocument();
    expect(mutate).not.toHaveBeenCalled();
  });

  it("submits trimmed values and redirects to a safe next path", async () => {
    nextParam = "/my-trips";
    mutate.mockImplementation((_v, opts) => opts.onSuccess());
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "  a@example.com ");
    await userEvent.type(screen.getByLabelText("Password"), "secret-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(mutate).toHaveBeenCalled());
    expect(mutate.mock.calls[0]![0]).toEqual({ email: "a@example.com", password: "secret-password" });
    expect(replace).toHaveBeenCalledWith("/my-trips");
  });

  it("ignores an unsafe next URL", async () => {
    nextParam = "https://evil.example";
    mutate.mockImplementation((_v, opts) => opts.onSuccess());
    render(<LoginForm />);
    await userEvent.type(screen.getByLabelText("Email"), "a@example.com");
    await userEvent.type(screen.getByLabelText("Password"), "secret-password");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
  });

  it("disables the button while submitting and shows server errors", () => {
    login.isPending = true;
    login.isError = true;
    login.error = new Error("x");
    render(<LoginForm />);
    expect(screen.getByRole("button", { name: "Signing in…" })).toBeDisabled();
    expect(screen.getByRole("alert")).toBeInTheDocument();
  });
});
