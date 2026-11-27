import React, { useState } from "react";
import { ArrowDown, ArrowUp, Check, Plus, Trash2, Users, X } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { useApp } from "../context/AppContext";
import { AdminPageShell } from "../components/AdminPageShell";
import {
  showAppSuccess,
  showCatalogAlert,
  showError,
} from "../components/AppAlert";

export function AdminFacultiesPage() {
  const {
    faculties,
    addFaculty,
    updateFaculty,
    reorderFaculties,
    getFacultyDeleteImpact,
    deleteFaculty,
  } = useApp();
  const [name, setName] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const isBusy = isAdding || Boolean(savingId);

  const handleAdd = async () => {
    if (!name.trim()) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setIsAdding(true);
    try {
      await addFaculty(name);
      showAppSuccess(
        "Faculty added",
        `${name.trim()} is now available for department setup.`,
      );
      setName("");
    } catch (error) {
      showError(error, "Add faculty", "DB_SAVE_FAILED", handleAdd);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRename = async (id: string) => {
    if (!editName.trim()) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setSavingId(id);
    try {
      await updateFaculty(id, { name: editName });
      showAppSuccess("Faculty renamed", "The faculty name was updated.");
      setEditingId(null);
      setEditName("");
    } catch (error) {
      showError(error, "Rename faculty", "DB_SAVE_FAILED");
    } finally {
      setSavingId(null);
    }
  };

  const handleReorder = async (id: string, direction: -1 | 1) => {
    const index = faculties.findIndex((faculty) => faculty.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= faculties.length) return;
    const ordered = [...faculties];
    [ordered[index], ordered[nextIndex]] = [ordered[nextIndex], ordered[index]];
    setSavingId(id);
    try {
      await reorderFaculties(ordered.map((faculty) => faculty.id));
      showAppSuccess("Order updated", "Faculty order was saved.");
    } catch (error) {
      showError(error, "Reorder faculties", "DB_SAVE_FAILED");
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string, facultyName: string) => {
    setSavingId(id);
    try {
      const impact = await getFacultyDeleteImpact(id);
      const details =
        `This will remove ${impact.departments} departments, ` +
        `${impact.courses} courses, and ${impact.questions} questions.`;
      if (!window.confirm(`Delete "${facultyName}"? ${details}`)) return;
      if (
        impact.departments > 0 &&
        !window.confirm(
          `This faculty still has ${impact.departments} departments. Confirm that you want to delete all ${impact.departments} departments.`,
        )
      ) {
        return;
      }
      const confirmation = window.prompt(
        `Type ${facultyName} to confirm deletion.`,
      );
      if (confirmation?.trim() !== facultyName) return;

      await deleteFaculty(id);
      showAppSuccess("Faculty deleted", details);
    } catch (error) {
      showError(error, "Delete faculty", "DB_SAVE_FAILED", () =>
        handleDelete(id, facultyName),
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <AdminPageShell title="Faculties" subtitle="Manage academic faculties">
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#E9F9F1]">
              <Users className="h-6 w-6 text-[#3ecf62]" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-[#1B4D5C]">
                Add faculty
              </h3>
              <p className="text-sm text-zinc-500">
                Create faculties for your institution.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Enter faculty name..."
              className="h-11 border-[#D7E4E8] bg-white"
            />
            <Button
              onClick={handleAdd}
              disabled={isBusy || !name.trim()}
              className="bg-[#3ecf62] hover:bg-[#2bbd52]"
            >
              <Plus className="h-4 w-4" />
              {isAdding ? "Adding..." : "Add"}
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          {faculties.length === 0 ? (
            <Card className="border border-dashed border-[#D7E4E8] bg-white p-8 text-center">
              <p className="text-zinc-500">No faculties yet.</p>
            </Card>
          ) : (
            faculties.map((faculty, index) => {
              return (
                <Card
                  key={faculty.id}
                  className="border border-[#E7E9EC] bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      {editingId === faculty.id ? (
                        <div className="flex gap-2">
                          <Input
                            autoFocus
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            aria-label="New faculty name"
                            className="h-11 border-[#D7E4E8] bg-white"
                          />
                          <Button
                            onClick={() => handleRename(faculty.id)}
                            disabled={isBusy || !editName.trim()}
                            aria-label="Save faculty name"
                          >
                            <Check className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            onClick={() => setEditingId(null)}
                            disabled={isBusy}
                            aria-label="Cancel rename"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <>
                          <h4 className="break-words text-lg font-semibold text-[#1B4D5C]">
                            {faculty.name}
                          </h4>
                          <p className="text-sm text-zinc-500">
                            Created{" "}
                            {new Date(faculty.createdAt).toLocaleDateString()}
                          </p>
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleReorder(faculty.id, -1)}
                        disabled={isBusy || index === 0}
                        aria-label={`Move ${faculty.name} up`}
                      >
                        <ArrowUp className="h-4 w-4" />
                        Up
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => handleReorder(faculty.id, 1)}
                        disabled={
                          isBusy || index === faculties.length - 1
                        }
                        aria-label={`Move ${faculty.name} down`}
                      >
                        <ArrowDown className="h-4 w-4" />
                        Down
                      </Button>
                      {editingId !== faculty.id && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            setEditingId(faculty.id);
                            setEditName(faculty.name);
                          }}
                          disabled={isBusy}
                        >
                          Rename
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        onClick={() => handleDelete(faculty.id, faculty.name)}
                        disabled={isBusy}
                        className="text-red-500 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4" />
                        Delete
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </AdminPageShell>
  );
}
