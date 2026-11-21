import React, { useEffect, useState } from "react";
import { Check, Clock3, X } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { AdminPageShell } from "../components/AdminPageShell";
import { useApp } from "../context/AppContext";
import {
  AdminRequest,
  resolveAdminRequest,
  subscribeToAdminRequests,
} from "../../lib/adminRequests";
import { showAppSuccess, showError } from "../components/AppAlert";

export function AdminRequestsPage() {
  const { user } = useApp();
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [filter, setFilter] = useState<"pending" | "approved" | "denied">("pending");
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (user?.role !== "admin") return;
    return subscribeToAdminRequests(
      (nextRequests) => {
        setRequests(nextRequests);
        setLoadError(null);
      },
      (error) => {
        showError(error, "Load admin requests", "DB_PERMISSION_DENIED");
        setLoadError("Requests couldn't be loaded. Check your connection and reload this page.");
      },
    );
  }, [user?.role]);

  const visibleRequests = requests.filter((request) => request.status === filter);

  const resolve = async (request: AdminRequest, status: "approved" | "denied") => {
    setWorkingId(request.id);
    try {
      await resolveAdminRequest(request, status);
      showAppSuccess(
        status === "approved" ? "Access approved" : "Request denied",
        status === "approved"
          ? "The student can now use the approved Arcada feature."
          : "The request is closed and won't be approved.",
      );
    } catch (error) {
      showError(error, "Resolve admin request", "DB_SAVE_FAILED", () => resolve(request, status));
    } finally {
      setWorkingId(null);
    }
  };

  if (user?.role !== "admin") {
    return null;
  }

  return (
    <AdminPageShell title="Admin Requests" subtitle="Review upload access requests">
      <div className="space-y-5">
        {loadError && (
          <div role="alert" className="rounded-sm border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {loadError}
          </div>
        )}
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[#1B4D5C]">{visibleRequests.length} {filter} requests</p>
            <p className="text-xs text-zinc-500">Most recent first</p>
          </div>
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value as typeof filter)}
            className="h-10 rounded-sm border border-[#D7E4E8] bg-white px-3 text-sm text-[#1B4D5C]"
            aria-label="Filter requests"
          >
            <option value="pending">Pending</option>
            <option value="approved">Approved history</option>
            <option value="denied">Denied history</option>
          </select>
        </div>

        {visibleRequests.length === 0 ? (
          <Card className="border border-dashed border-[#D7E4E8] bg-white p-10 text-center">
            <Clock3 className="mx-auto mb-3 h-8 w-8 text-zinc-300" />
            <p className="font-semibold text-[#1B4D5C]">No {filter} requests</p>
          </Card>
        ) : (
          visibleRequests.map((request) => (
            <Card key={request.id} className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-bold text-[#1B4D5C]">{request.userName}</h2>
                  <p className="text-sm text-zinc-500">{request.userEmail}</p>
                </div>
                <p className="text-xs text-zinc-500">
                  {new Date(request.createdAt).toLocaleDateString()}
                </p>
              </div>
              <div className="mt-4 grid gap-3 text-sm md:grid-cols-2">
                <p><span className="font-semibold text-[#1B4D5C]">Department:</span> {request.department || "Not provided"}</p>
                <p><span className="font-semibold text-[#1B4D5C]">Status:</span> {request.status}</p>
              </div>
              <p className="mt-4 rounded-sm bg-[#F5F7F6] p-3 text-sm leading-6 text-zinc-600">{request.reason}</p>
              {request.status === "pending" && (
                <div className="mt-4 flex flex-wrap gap-3">
                  <Button
                    onClick={() => resolve(request, "approved")}
                    disabled={workingId === request.id}
                    className="bg-[#3ecf62] hover:bg-[#2bbd52]"
                  >
                    <Check className="mr-2 h-4 w-4" /> Approve
                  </Button>
                  <Button
                    onClick={() => resolve(request, "denied")}
                    disabled={workingId === request.id}
                    variant="outline"
                    className="border-red-200 text-red-600 hover:bg-red-50"
                  >
                    <X className="mr-2 h-4 w-4" /> Deny
                  </Button>
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </AdminPageShell>
  );
}
