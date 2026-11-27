import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Award,
  Check,
  Plus,
  Trash2,
  X,
} from "lucide-react";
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

export function AdminAcademicYearsPage() {
  const {
    academicYears,
    addAcademicYear,
    deleteAcademicYear,
    updateAcademicYear,
    reorderAcademicYears,
    getAcademicYearDeleteImpact,
  } = useApp();
  const [year, setYear] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editYear, setEditYear] = useState("");
  const isBusy = isAdding || Boolean(savingId);

  const handleAdd = async () => {
    if (!year.trim()) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setIsAdding(true);
    try {
      await addAcademicYear(year, false);
      showAppSuccess(
        "Academic year added",
        `${year.trim()} is now available for question uploads.`,
      );
      setYear("");
    } catch (error) {
      showError(error, "Add academic year", "DB_SAVE_FAILED", handleAdd);
    } finally {
      setIsAdding(false);
    }
  };

  const handleRename = async (id: string, previousYear: string) => {
    if (!editYear.trim()) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setSavingId(id);
    try {
      if (editYear.trim() !== previousYear) {
        const impact = await getAcademicYearDeleteImpact(id);
        const confirmed = window.confirm(
          `Rename "${previousYear}" to "${editYear.trim()}"? This also updates the year label on ${impact.questions} question document(s) currently labeled "${previousYear}".`,
        );
        if (!confirmed) return;
      }
      await updateAcademicYear(id, { year: editYear });
      showAppSuccess(
        "Academic year renamed",
        "The catalog label and matching question labels were updated.",
      );
      setEditingId(null);
      setEditYear("");
    } catch (error) {
      showError(error, "Rename academic year", "DB_SAVE_FAILED");
    } finally {
      setSavingId(null);
    }
  };

  const handleReorder = async (id: string, direction: -1 | 1) => {
    const index = academicYears.findIndex((entry) => entry.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= academicYears.length) return;
    const ordered = [...academicYears];
    [ordered[index], ordered[nextIndex]] = [ordered[nextIndex], ordered[index]];
    setSavingId(id);
    try {
      await reorderAcademicYears(ordered.map((entry) => entry.id));
      showAppSuccess("Order updated", "Academic year order was saved.");
    } catch (error) {
      showError(error, "Reorder academic years", "DB_SAVE_FAILED");
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string, yearLabel: string) => {
    setSavingId(id);
    try {
      const impact = await getAcademicYearDeleteImpact(id);
      const details =
        `This will remove ${impact.departments} departments, ` +
        `${impact.courses} courses, and ${impact.questions} questions labeled "${yearLabel}".`;
      if (!window.confirm(`Delete "${yearLabel}"? ${details}`)) return;
      const confirmation = window.prompt(
        `Type ${yearLabel} to confirm deletion.`,
      );
      if (confirmation?.trim() !== yearLabel) return;

      await deleteAcademicYear(id);
      showAppSuccess("Academic year deleted", details);
    } catch (error) {
      showError(error, "Delete academic year", "DB_SAVE_FAILED", () =>
        handleDelete(id, yearLabel),
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleToggleActive = async (id: string, isActive: boolean) => {
    setSavingId(id);
    try {
      await updateAcademicYear(id, { isActive: !isActive });
      showAppSuccess(
        "Academic year updated",
        `The academic year is now ${isActive ? "inactive" : "active"}.`,
      );
    } catch (error) {
      showError(error, "Update academic year", "DB_SAVE_FAILED", () =>
        handleToggleActive(id, isActive),
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <AdminPageShell
      title="Academic Years"
      subtitle="Manage the academic years used for question sets"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#E9F9F1]">
              <Award className="h-6 w-6 text-[#3ecf62]" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-[#1B4D5C]">
                Add academic year
              </h3>
              <p className="text-sm text-zinc-500">
                Create a stored year for course question banks.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Input
              value={year}
              onChange={(event) => setYear(event.target.value)}
              placeholder="e.g. 2024/2025"
              className="h-11 border-[#D7E4E8] bg-white"
            />
            <Button
              onClick={handleAdd}
              disabled={isBusy || !year.trim()}
              className="bg-[#3ecf62] hover:bg-[#2bbd52]"
            >
              <Plus className="h-4 w-4" />
              {isAdding ? "Adding..." : "Add"}
            </Button>
          </div>
        </Card>

        <div className="space-y-4">
          {academicYears.length === 0 ? (
            <Card className="border border-dashed border-[#D7E4E8] bg-white p-8 text-center">
              <p className="text-zinc-500">No academic years yet.</p>
            </Card>
          ) : (
            academicYears.map((entry, index) => {
              return (
                <Card
                  key={entry.id}
                  className="border border-[#E7E9EC] bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      {editingId === entry.id ? (
                        <div className="flex gap-2">
                          <Input
                            autoFocus
                            value={editYear}
                            onChange={(event) => setEditYear(event.target.value)}
                            aria-label="New academic year label"
                            className="h-11 border-[#D7E4E8] bg-white"
                          />
                          <Button
                            onClick={() =>
                              handleRename(entry.id, entry.year)
                            }
                            disabled={isBusy || !editYear.trim()}
                            aria-label="Save academic year label"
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
                            {entry.year}
                          </h4>
                          <p className="text-sm text-zinc-500">
                            {entry.isActive ? "Active" : "Inactive"}
                          </p>
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        onClick={() => handleReorder(entry.id, -1)}
                        disabled={isBusy || index === 0}
                        aria-label={`Move ${entry.year} up`}
                      >
                        <ArrowUp className="h-4 w-4" />
                        Up
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => handleReorder(entry.id, 1)}
                        disabled={
                          isBusy || index === academicYears.length - 1
                        }
                        aria-label={`Move ${entry.year} down`}
                      >
                        <ArrowDown className="h-4 w-4" />
                        Down
                      </Button>
                      {editingId !== entry.id && (
                        <Button
                          variant="outline"
                          onClick={() => {
                            setEditingId(entry.id);
                            setEditYear(entry.year);
                          }}
                          disabled={isBusy}
                        >
                          Rename
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        onClick={() =>
                          handleToggleActive(entry.id, entry.isActive)
                        }
                        disabled={isBusy}
                        className="border-[#D7E4E8] text-[#1B4D5C]"
                      >
                        {entry.isActive ? "Set inactive" : "Set active"}
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => handleDelete(entry.id, entry.year)}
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
