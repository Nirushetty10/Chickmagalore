import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { RequireRole } from "@/features/admin/RequireRole";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }), usePathname: () => "/admin/places" }));

const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/features/auth/useAuth", () => ({ useAuth: () => auth.value }));

beforeEach(() => replace.mockClear());

const ui = () => render(<RequireRole role="ADMIN"><p>secret admin content</p></RequireRole>);

describe("RequireRole", () => {
  it("shows a spinner and nothing else while loading", () => {
    auth.value = { user: null, isLoading: true };
    ui();
    expect(screen.getByRole("progressbar")).toBeInTheDocument();
    expect(screen.queryByText("secret admin content")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("sends anonymous visitors to sign in and returns them afterwards", () => {
    auth.value = { user: null, isLoading: null };
    ui();
    expect(screen.queryByText("secret admin content")).not.toBeInTheDocument();
    expect(replace).toHaveBeenCalledWith("/login?next=%2Fadmin%2Fplaces");
  });

  it("blocks signed-in users without the role", () => {
    auth.value = { user: { id: "1", roles: ["TRAVELER", "PROVIDER"] }, isLoading: null };
    ui();
    expect(screen.getByRole("alert")).toHaveTextContent(/don't have access/);
    expect(screen.queryByText("secret admin content")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it("renders children for admins", () => {
    auth.value = { user: { id: "1", roles: ["ADMIN"] }, isLoading: null };
    ui();
    expect(screen.getByText("secret admin content")).toBeInTheDocument();
  });
});
