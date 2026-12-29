import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Header } from "@/components/layout/Header";
import { NAV_ITEMS, isActive } from "@/components/layout/nav";

const path = vi.hoisted(() => ({ value: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => path.value, useRouter: () => ({ replace: vi.fn() }) }));
const auth = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock("@/features/auth/useAuth", () => ({ useAuth: () => auth.value }));

const logoutMutate = vi.fn();
const state = (user: unknown, isLoading: true | null = null) => {
  auth.value = { user, isLoading, logout: { mutate: logoutMutate, isPending: false } };
};

beforeEach(() => {
  logoutMutate.mockClear();
  path.value = "/";
  state(null);
});

describe("Header", () => {
  it("always shows the trip planner call to action and the primary navigation", () => {
    render(<Header />);
    expect(screen.getByRole("link", { name: /Plan Your Trip/ })).toHaveAttribute("href", "/plan-your-trip");
    const nav = screen.getByRole("navigation", { name: "Primary" });
    for (const item of NAV_ITEMS) expect(nav).toHaveTextContent(item.label);
    expect(screen.getByRole("link", { name: "Search" })).toHaveAttribute("href", "/explore");
  });

  it("marks the current section", () => {
    path.value = "/stays";
    render(<Header />);
    expect(screen.getByRole("link", { name: "Stays" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
    expect(isActive("/places/falls", "/places")).toBe(true);
    expect(isActive("/placesx", "/places")).toBe(false);
    expect(isActive("/anything", "/")).toBe(false);
  });

  it("opens the mobile menu with every navigation item and business link", async () => {
    render(<Header />);
    await userEvent.click(screen.getByRole("button", { name: "Open menu" }));
    const nav = await screen.findByRole("navigation", { name: "Main navigation" });
    for (const item of NAV_ITEMS) expect(nav).toHaveTextContent(item.label);
    expect(nav).toHaveTextContent("List your business");
  });

  it("sends visitors to sign in, and favorites to sign-in with a return path", () => {
    render(<Header />);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Favorites" })).toHaveAttribute("href", "/login?next=/my-favorites");
  });

  it("gives a business account only its dashboard, with no traveller navigation", () => {
    state({ id: "2", name: "Ravi", email: "r@example.com", roles: ["TRAVELER", "PROVIDER"] });
    render(<Header />);
    expect(screen.queryByRole("link", { name: "Favorites" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Places" })).not.toBeInTheDocument();
  });

  it("gives signed-in users an account menu with their pages, and role links only when they hold the role", async () => {
    state({ id: "1", name: "Asha", email: "a@example.com", roles: ["TRAVELER"] });
    render(<Header />);
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Favorites" })).toHaveAttribute("href", "/my-favorites");
    await userEvent.click(screen.getByRole("button", { name: "Account menu" }));
    expect(await screen.findByRole("menuitem", { name: "Saved trips" })).toHaveAttribute("href", "/my-trips");
    expect(screen.getByRole("menuitem", { name: "My profile" })).toHaveAttribute("href", "/profile");
    expect(screen.queryByRole("menuitem", { name: "Provider dashboard" })).not.toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Admin" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(logoutMutate).toHaveBeenCalled();
  });

  it("shows neither sign-in nor the account menu while the session is loading", () => {
    state(null, true);
    render(<Header />);
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Account menu" })).not.toBeInTheDocument();
  });
});
