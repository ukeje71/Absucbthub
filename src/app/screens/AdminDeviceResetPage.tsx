import React, { useState } from "react";
import { Search, Smartphone, Trash2 } from "lucide-react";
import { AdminPageShell } from "../components/AdminPageShell";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { useApp } from "../context/AppContext";
import {
  AdminDeviceInfo,
  findAdminDeviceByEmail,
  resetAdminDevice,
} from "../../lib/deviceSession";
import { showAppSuccess, showError } from "../components/AppAlert";

export function AdminDeviceResetPage() {
  const { user } = useApp();
  const [email, setEmail] = useState("");
  const [student, setStudent] = useState<AdminDeviceInfo | null>(null);
  const [searching, setSearching] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (user?.role !== "admin") return null;

  const searchStudent = async (event: React.FormEvent) => {
    event.preventDefault();
    setSearching(true);
    setStudent(null);
    setErrorMessage("");
    try {
      setStudent(await findAdminDeviceByEmail(email));
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Student search failed.",
      );
      showError(error, "Search student device", "DB_PERMISSION_DENIED");
    } finally {
      setSearching(false);
    }
  };

  const resetDevice = async () => {
    if (!student?.activeDevice || resetting) return;
    const confirmed = window.confirm(
      `Reset the active device for ${student.email}? They will be able to sign in on another device.`,
    );
    if (!confirmed) return;

    setResetting(true);
    setErrorMessage("");
    try {
      await resetAdminDevice(student.uid);
      setStudent((current) =>
        current ? { ...current, activeDevice: null } : current,
      );
      showAppSuccess(
        "Device reset",
        `${student.email} can now sign in on another device.`,
      );
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "The device lock could not be reset.",
      );
      showError(error, "Reset student device", "DB_SAVE_FAILED");
    } finally {
      setResetting(false);
    }
  };

  return (
    <AdminPageShell
      title="Reset device"
      subtitle="Manage a student's active device"
    >
      <div className="space-y-4">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <form onSubmit={searchStudent} className="space-y-3">
            <label
              htmlFor="student-email"
              className="block text-sm font-semibold text-[#1B4D5C]"
            >
              Student email
            </label>
            <input
              id="student-email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="student@example.com"
              className="h-12 w-full rounded-sm border border-[#D7E4E8] bg-white px-3 text-sm text-[#1B4D5C]"
            />
            <Button
              type="submit"
              disabled={searching}
              className="w-full bg-[#3ecf62] hover:bg-[#2bbd52]"
            >
              <Search className="mr-2 h-4 w-4" />
              {searching ? "Searching..." : "Search student"}
            </Button>
          </form>
        </Card>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-sm border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        {student && (
          <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm bg-[#E9F9F1]">
                <Smartphone className="h-5 w-5 text-[#3ecf62]" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="break-all font-bold text-[#1B4D5C]">
                  {student.email}
                </h2>
                {student.activeDevice ? (
                  <div className="mt-3 space-y-1 text-sm text-zinc-600">
                    <p>
                      <span className="font-semibold text-[#1B4D5C]">
                        Platform:
                      </span>{" "}
                      {student.activeDevice.platform}
                    </p>
                    <p>
                      <span className="font-semibold text-[#1B4D5C]">
                        Last seen:
                      </span>{" "}
                      {student.activeDevice.lastSeenAt
                        ? new Date(
                            student.activeDevice.lastSeenAt,
                          ).toLocaleString()
                        : "Not available"}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-zinc-600">
                    This student has no active device lock.
                  </p>
                )}
              </div>
            </div>
            {student.activeDevice && (
              <Button
                type="button"
                variant="outline"
                onClick={resetDevice}
                disabled={resetting}
                className="mt-5 w-full border-red-200 text-red-700 hover:bg-red-50"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {resetting ? "Resetting..." : "Reset device"}
              </Button>
            )}
          </Card>
        )}
      </div>
    </AdminPageShell>
  );
}
