import { AxiosError, AxiosHeaders } from "axios";
import { describe, it, expect } from "vitest";
import { toApiError } from "@/services/api";

describe("toApiError", () => {
  it("reads the server error envelope", () => {
    const err = new AxiosError("fail", "ERR_BAD_REQUEST", undefined, undefined, {
      status: 404,
      statusText: "Not Found",
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { error: { code: "NOT_FOUND", message: "Nope", requestId: "abc" } },
    });
    expect(toApiError(err)).toEqual({ code: "NOT_FOUND", message: "Nope", requestId: "abc", status: 404 });
  });

  it("maps network failures to a friendly message", () => {
    const res = toApiError(new AxiosError("Network Error"));
    expect(res.code).toBe("NETWORK_ERROR");
    expect(res.status).toBeNull();
  });

  it("handles non-axios errors", () => {
    expect(toApiError(new Error("x")).code).toBe("UNKNOWN");
  });
});

describe("silent token refresh", () => {
  const respond = (config: { url?: string }, status: number, data: unknown = {}) => ({ data, status, statusText: "", headers: {}, config });
  const fail = (config: { url?: string }, status = 401) =>
    Promise.reject(new AxiosError("fail", "ERR", config as never, undefined, respond(config, status, { error: { code: "UNAUTHORIZED", message: "no", requestId: "r" } }) as never));

  it("refreshes once on 401 and retries the original request", async () => {
    const { api } = await import("@/services/api");
    const calls: string[] = [];
    let first = true;
    api.defaults.adapter = async (config) => {
      calls.push(config.url ?? "");
      if (config.url === "/auth/refresh") return respond(config, 200) as never;
      if (first) {
        first = false;
        return fail(config) as never;
      }
      return respond(config, 200, { ok: true }) as never;
    };
    const res = await api.get("/things");
    expect(res.data).toEqual({ ok: true });
    expect(calls).toEqual(["/things", "/auth/refresh", "/things"]);
  });

  it("surfaces the 401 when the refresh itself fails, without looping", async () => {
    const { api } = await import("@/services/api");
    const calls: string[] = [];
    api.defaults.adapter = async (config) => {
      calls.push(config.url ?? "");
      return fail(config) as never;
    };
    await expect(api.get("/things")).rejects.toMatchObject({ response: { status: 401 } });
    expect(calls).toEqual(["/things", "/auth/refresh"]);
  });

  it("does not try to refresh failed logins", async () => {
    const { api } = await import("@/services/api");
    const calls: string[] = [];
    api.defaults.adapter = async (config) => {
      calls.push(config.url ?? "");
      return fail(config) as never;
    };
    await expect(api.post("/auth/login", {})).rejects.toBeTruthy();
    expect(calls).toEqual(["/auth/login"]);
  });
});
