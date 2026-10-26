import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { PlaceForm } from "@/features/admin/PlaceForm";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const post = vi.hoisted(() => vi.fn());
const get = vi.hoisted(() => vi.fn());
vi.mock("@/services/api", async (orig) => ({ ...(await orig<typeof import("@/services/api")>()), api: { get, post, patch: vi.fn() } }));

const DEST = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue({ data: { items: [{ id: DEST, name: "Chikmagalur" }] } });
  post.mockResolvedValue({ data: { id: "x" } });
});

const renderForm = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><PlaceForm /></QueryClientProvider>);

describe("PlaceForm (new)", () => {
  it("shows validation errors and does not call the API", async () => {
    renderForm();
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Choose a destination")).toBeInTheDocument();
    expect(screen.getByText("Enter a name")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it("submits a cleaned payload and returns to the list", async () => {
    renderForm();
    await userEvent.click(screen.getByLabelText("Destination"));
    await userEvent.click(await screen.findByRole("option", { name: "Chikmagalur" }));
    await userEvent.type(screen.getByLabelText("Name"), "Mullayanagiri");
    await userEvent.type(screen.getByLabelText("Slug"), "mullayanagiri");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0]![0]).toBe("/admin/places");
    expect(post.mock.calls[0]![1]).toMatchObject({ destinationId: DEST, slug: "mullayanagiri", name: "Mullayanagiri", overview: null, latitude: null, status: "DRAFT" });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin/places"));
  });
});
