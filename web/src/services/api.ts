import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

const baseURL = `${process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000"}/api/v1`;

/** Shared client. Cookies are sent for the session-based auth added in Phase 5. */
export const api = axios.create({ baseURL, withCredentials: true, timeout: 10_000 });

let refreshing: Promise<unknown> | null = null;
const NO_REFRESH = /^\/auth\/(login|register|refresh|logout)/;

/**
 * On a 401 (e.g. expired 15-minute access token) refresh once, then retry the request.
 * Concurrent 401s share a single refresh call so the rotating token is not spent twice.
 */
api.interceptors.response.use(
  (r) => r,
  async (error: unknown) => {
    if (error instanceof AxiosError && error.response?.status === 401 && error.config) {
      const original = error.config as InternalAxiosRequestConfig & { _retried?: boolean };
      if (!original._retried && !NO_REFRESH.test(original.url ?? "")) {
        original._retried = true;
        refreshing ??= api.post("/auth/refresh").finally(() => {
          refreshing = null;
        });
        try {
          await refreshing;
          return api(original);
        } catch {
          // fall through: surface the original 401
        }
      }
    }
    return Promise.reject(error);
  },
);

export interface ApiErrorShape {
  code: string;
  message: string;
  requestId: string | null;
  status: number | null;
}

/** Converts any thrown value into a predictable shape for UI error states. */
export function toApiError(err: unknown): ApiErrorShape {
  if (err instanceof AxiosError) {
    const body = err.response?.data?.error;
    return {
      code: body?.code ?? (err.code === "ECONNABORTED" ? "TIMEOUT" : "NETWORK_ERROR"),
      message: body?.message ?? "We couldn't reach the server. Please try again.",
      requestId: body?.requestId ?? null,
      status: err.response?.status ?? null,
    };
  }
  return { code: "UNKNOWN", message: "Something went wrong.", requestId: null, status: null };
}
