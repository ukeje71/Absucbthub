import { auth } from "./firebase";

export interface AccessStatus {
  accessExpiresAt: string | null;
  trialEndsAt: string | null;
  subscriptionExpiresAt: string | null;
  planId: string | null;
  serverTime: string;
}

export interface AcademicProfile {
  faculty: string;
  department: string;
  level: string;
}

interface ApiErrorPayload {
  error?: unknown;
  errorCode?: unknown;
  expiryDate?: unknown;
}

function getBackendApiBaseUrl(): string {
  const defaultBaseUrl = import.meta.env.DEV
    ? "http://localhost:5000"
    : "https://absucbthub.onrender.com";

  return (
    (import.meta.env.VITE_API_BASE_URL as string | undefined) ||
    defaultBaseUrl
  ).replace(/\/$/, "");
}

export async function requestAuthenticatedApi<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in again to continue.");

  const idToken = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${idToken}`);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;
  try {
    response = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(path === "/api/account" ? 120_000 : 30_000),
    });
  } catch {
    const error = new Error(
      "Couldn't reach the account server. Check your connection and try again.",
    );
    error.name = "API_NETWORK_ERROR";
    throw error;
  }

  let payload: ApiErrorPayload & Record<string, unknown>;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The account server returned an invalid response.");
  }

  if (!response.ok) {
    const error = new Error(
      typeof payload.error === "string"
        ? payload.error
        : `The account request failed (${response.status}).`,
    );
    if (typeof payload.errorCode === "string") {
      error.name = payload.errorCode;
    }
    throw error;
  }

  return payload as T;
}

export function getAccessStatus(): Promise<AccessStatus> {
  return requestAuthenticatedApi<AccessStatus>("/api/access/status");
}

export function saveAcademicProfile(
  profile: AcademicProfile,
): Promise<{ success: true }> {
  return requestAuthenticatedApi<{ success: true }>(
    "/api/account/academic-profile",
    {
    method: "POST",
    body: JSON.stringify(profile),
    },
  );
}

export function deleteAccount(): Promise<{ success: true }> {
  return requestAuthenticatedApi<{ success: true }>("/api/account", {
    method: "DELETE",
  });
}
