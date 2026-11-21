import React, { useState } from "react";
import { Plus, Trash2, Users } from "lucide-react";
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
  const { faculties, addFaculty, deleteFaculty } = useApp();
  const [name, setName] = useState("");
  const [isAdding, setIsAdding] = useState(false);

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
        `${name.trim()} is now available for department setup.`
      );
      setName("");
    } catch (error) {
      showError(error, "Add faculty", "DB_SAVE_FAILED", handleAdd);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this faculty?")) return;
    try {
      await deleteFaculty(id);
      showAppSuccess("Faculty deleted", "The faculty was removed from the catalog.");
    } catch (error) {
      showError(error, "Delete faculty", "DB_SAVE_FAILED", () => handleDelete(id));
    }
  };

  return (
    <AdminPageShell title="Faculties" subtitle="Manage academic faculties">
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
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
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter faculty name..."
              className="h-11 border-[#D7E4E8] bg-white"
            />
            <Button
              onClick={handleAdd}
              disabled={isAdding || !name.trim()}
              className="bg-[#3ecf62] hover:bg-[#2bbd52]"
            >
              <Plus className="mr-2 h-4 w-4" />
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
            faculties.map((faculty) => (
              <Card
                key={faculty.id}
                className="border border-[#E7E9EC] bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h4 className="text-lg font-semibold text-[#1B4D5C]">
                      {faculty.name}
                    </h4>
                    <p className="text-sm text-zinc-500">
                      Created {new Date(faculty.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => handleDelete(faculty.id)}
                    className="text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </AdminPageShell>
  );
}
