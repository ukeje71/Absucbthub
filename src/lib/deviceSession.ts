import { auth } from "./firebase";
import { getOrCreateDeviceId } from "./questionStorage";
import { requestAuthenticatedApi } from "./account";

const DAY_MS = 24 * 60 * 60 * 1000;
const OFFLINE_LIMIT_MS = 7 * DAY_MS;
const CHECK_IN_STORAGE_PREFIX = "arcada-device-check-in:";

interface DeviceSessionResponse {
  success: true;
  serverTime: string;
}

interface StoredCheckIn {
  lastCheckInAt: string;
  lastSeenServerTime: string;
}

export interface AdminDeviceInfo {
  uid: string;
  email: string;
  activeDevice: {
    lastSeenAt: string | null;
    platform: string;
  } | null;
}

function checkInKey(uid: string): string {
  return `${CHECK_IN_STORAGE_PREFIX}${uid}`;
}

function parseServerTime(serverTime: string): number {
  const timestamp = Date.parse(serverTime);
  if (!Number.isFinite(timestamp)) {
    throw new Error("The session server returned an invalid time.");
  }
  return timestamp;
}

function saveCheckIn(uid: string, serverTime: string): void {
  const serverTimestamp = parseServerTime(serverTime);
  let lastSeenServerTime = serverTimestamp;
  const previous = localStorage.getItem(checkInKey(uid));
  if (previous) {
    const stored = JSON.parse(previous) as Partial<StoredCheckIn>;
    const previousServerTime =
      typeof stored.lastSeenServerTime === "string"
        ? Date.parse(stored.lastSeenServerTime)
        : Number.NaN;
    if (Number.isFinite(previousServerTime)) {
      lastSeenServerTime = Math.max(lastSeenServerTime, previousServerTime);
    }
  }

  const checkIn: StoredCheckIn = {
    lastCheckInAt: new Date(serverTimestamp).toISOString(),
    lastSeenServerTime: new Date(lastSeenServerTime).toISOString(),
  };
  localStorage.setItem(checkInKey(uid), JSON.stringify(checkIn));
}

export function getOfflineCheckInStatus(uid: string): {
  allowed: boolean;
  lastCheckInAt: string | null;
} {
  const saved = localStorage.getItem(checkInKey(uid));
  if (!saved) return { allowed: false, lastCheckInAt: null };

  const checkIn = JSON.parse(saved) as Partial<StoredCheckIn>;
  if (
    typeof checkIn.lastCheckInAt !== "string" ||
    typeof checkIn.lastSeenServerTime !== "string"
  ) {
    throw new Error("The saved device check-in is invalid.");
  }

  const lastCheckInAt = Date.parse(checkIn.lastCheckInAt);
  const lastSeenServerTime = Date.parse(checkIn.lastSeenServerTime);
  if (!Number.isFinite(lastCheckInAt) || !Number.isFinite(lastSeenServerTime)) {
    throw new Error("The saved device check-in is invalid.");
  }

  const effectiveNow = Math.max(Date.now(), lastSeenServerTime);
  if (effectiveNow > lastSeenServerTime) {
    localStorage.setItem(
      checkInKey(uid),
      JSON.stringify({
        lastCheckInAt: checkIn.lastCheckInAt,
        lastSeenServerTime: new Date(effectiveNow).toISOString(),
      } satisfies StoredCheckIn),
    );
  }

  return {
    allowed: effectiveNow - lastCheckInAt <= OFFLINE_LIMIT_MS,
    lastCheckInAt: checkIn.lastCheckInAt,
  };
}

export function isSessionNetworkError(error: unknown): boolean {
  return error instanceof Error && error.name === "API_NETWORK_ERROR";
}

async function sendDeviceSessionRequest(
  path: "/api/session/claim" | "/api/session/heartbeat" | "/api/session/release",
): Promise<void> {
  const deviceId = await getOrCreateDeviceId();
  const response = await requestAuthenticatedApi<DeviceSessionResponse>(path, {
    method: "POST",
    body: JSON.stringify({ deviceId }),
  });
  const user = auth.currentUser;
  if (user) saveCheckIn(user.uid, response.serverTime);
}

export function claimDeviceSession(): Promise<void> {
  return sendDeviceSessionRequest("/api/session/claim");
}

export function heartbeatDeviceSession(): Promise<void> {
  return sendDeviceSessionRequest("/api/session/heartbeat");
}

export async function releaseDeviceSession(): Promise<void> {
  const deviceId = await getOrCreateDeviceId();
  await requestAuthenticatedApi<DeviceSessionResponse>("/api/session/release", {
    method: "POST",
    body: JSON.stringify({ deviceId }),
  });
}

export async function findAdminDeviceByEmail(
  email: string,
): Promise<AdminDeviceInfo> {
  return requestAuthenticatedApi<AdminDeviceInfo>(
    `/api/session/admin/device?email=${encodeURIComponent(email.trim())}`,
  );
}

export function resetAdminDevice(uid: string): Promise<{ success: true }> {
  return requestAuthenticatedApi<{ success: true }>("/api/session/admin/reset", {
    method: "POST",
    body: JSON.stringify({ uid }),
  });
}
