import React, { useState } from "react";
import { Award, Plus, Trash2 } from "lucide-react";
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
  } = useApp();
  const [year, setYear] = useState("");
  const [isAdding, setIsAdding] = useState(false);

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
        `${year.trim()} is now available for question uploads.`
      );
      setYear("");
    } catch (error) {
      showError(error, "Add academic year", "DB_SAVE_FAILED", handleAdd);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this academic year?")) return;
    try {
      await deleteAcademicYear(id);
      showAppSuccess("Academic year deleted", "The year was removed from the catalog.");
    } catch (error) {
      showError(error, "Delete academic year", "DB_SAVE_FAILED", () => handleDelete(id));
    }
  };

  return (
    <AdminPageShell
      title="Academic Years"
      subtitle="Manage the academic years used for question sets"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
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
              onChange={(e) => setYear(e.target.value)}
              placeholder="e.g. 2024/2025"
              className="h-11 border-[#D7E4E8] bg-white"
            />
            <Button
              onClick={handleAdd}
              disabled={isAdding || !year.trim()}
              className="bg-[#3ecf62] hover:bg-[#2bbd52]"
            >
              <Plus className="mr-2 h-4 w-4" />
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
            academicYears.map((entry) => (
              <Card
                key={entry.id}
                className="border border-[#E7E9EC] bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-lg font-semibold text-[#1B4D5C]">
                      {entry.year}
                    </h4>
                    <p className="text-sm text-zinc-500">
                      {entry.isActive ? "Active" : "Inactive"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      onClick={() =>
                        updateAcademicYear(entry.id, {
                          isActive: !entry.isActive,
                        })
                      }
                      className="border-[#D7E4E8] text-[#1B4D5C]"
                    >
                      {entry.isActive ? "Set inactive" : "Set active"}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() => handleDelete(entry.id)}
                      className="text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </AdminPageShell>
  );
}
