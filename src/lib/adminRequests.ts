import {
  get,
  onValue,
  push,
  query,
  ref,
  update,
  orderByChild,
  equalTo,
  type Unsubscribe,
} from "firebase/database";
import { doc, setDoc } from "firebase/firestore";
import { db, realtimeDb } from "./firebase";

export type AdminRequestStatus = "pending" | "approved" | "denied";

export interface AdminRequest {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  reason: string;
  department: string | null;
  status: AdminRequestStatus;
  createdAt: number;
  resolvedAt: number | null;
}

const requestsRef = ref(realtimeDb, "adminRequests");

function toRequest(id: string, value: Omit<AdminRequest, "id">): AdminRequest {
  return { id, ...value };
}

export async function getCurrentUserRequest(userId: string) {
  const snapshot = await get(query(requestsRef, orderByChild("userId"), equalTo(userId)));
  const requests = Object.entries(snapshot.val() || {}).map(([id, value]) =>
    toRequest(id, value as Omit<AdminRequest, "id">),
  );
  return requests.sort((a, b) => b.createdAt - a.createdAt);
}

export function subscribeToAdminRequests(
  onChange: (requests: AdminRequest[]) => void,
  onError?: (error: Error) => void,
): Unsubscribe {
  return onValue(
    requestsRef,
    (snapshot) => {
      const requests = Object.entries(snapshot.val() || {}).map(([id, value]) =>
        toRequest(id, value as Omit<AdminRequest, "id">),
      );
      onChange(requests.sort((a, b) => b.createdAt - a.createdAt));
    },
    onError,
  );
}

export async function createAdminRequest(input: Omit<AdminRequest, "id">) {
  const request = push(requestsRef);
  if (!request.key) throw new Error("Unable to create request id");
  const requestData = { ...input };
  if (requestData.resolvedAt === null) {
    delete requestData.resolvedAt;
  }
  await update(request, requestData);
  return request.key;
}

export async function resolveAdminRequest(
  request: AdminRequest,
  status: Exclude<AdminRequestStatus, "pending">,
) {
  const resolvedAt = Date.now();
  const changes: Record<string, string | number> = {
    [`adminRequests/${request.id}/status`]: status,
    [`adminRequests/${request.id}/resolvedAt`]: resolvedAt,
  };

  if (status === "approved") {
    changes[`users/${request.userId}/role`] = "admin";
    await setDoc(doc(db, "users", request.userId), { role: "admin" }, { merge: true });
  }

  await update(ref(realtimeDb), changes);
}