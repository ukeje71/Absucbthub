import React, { useState } from "react";
import { Building2, Plus, Trash2 } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/ui/select";
import { useApp } from "../context/AppContext";
import { AdminPageShell } from "../components/AdminPageShell";
import { showAppSuccess, showCatalogAlert, showError } from "../components/AppAlert";

export function AdminDepartmentsPage() {
  const { faculties, departments, addDepartment, deleteDepartment } = useApp();
  const [name, setName] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  const handleAdd = async () => {
    if (!name.trim() || !facultyId) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setIsAdding(true);
    try {
      await addDepartment(name, facultyId);
      showAppSuccess(
        "Department added",
        `${name.trim()} is now available in the course catalog.`,
      );
      setName("");
      setFacultyId("");
    } catch (error) {
      showError(error, "Add department", "DB_SAVE_FAILED", handleAdd);
    } finally {
      setIsAdding(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this department?")) return;
    try {
      await deleteDepartment(id);
      showAppSuccess("Department deleted", "The department was removed from the catalog.");
    } catch (error) {
      showError(error, "Delete department", "DB_SAVE_FAILED", () => handleDelete(id));
    }
  };

  return (
    <AdminPageShell
      title="Departments"
      subtitle="Manage departments in your faculties"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-5">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-[#E9F9F1]">
              <Building2 className="h-6 w-6 text-[#3ecf62]" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-[#1B4D5C]">
                Add department
              </h3>
              <p className="text-sm text-zinc-500">
                Create departments under a faculty.
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Faculty</Label>
              <Select value={facultyId} onValueChange={setFacultyId}>
                <SelectTrigger className="h-11 border-[#D7E4E8] bg-white text-[#1B4D5C]">
                  <SelectValue placeholder="Choose faculty" />
                </SelectTrigger>
                <SelectContent>
                  {faculties.map((faculty) => (
                    <SelectItem key={faculty.id} value={faculty.id}>
                      {faculty.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex gap-3">
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter department name..."
                className="h-11 border-[#D7E4E8] bg-white"
              />
              <Button
                onClick={handleAdd}
                disabled={isAdding || !name.trim() || !facultyId}
                className="bg-[#3ecf62] hover:bg-[#2bbd52]"
              >
                <Plus className="mr-2 h-4 w-4" />
                {isAdding ? "Adding..." : "Add"}
              </Button>
            </div>
          </div>
        </Card>

        <div className="space-y-4">
          {departments.length === 0 ? (
            <Card className="border border-dashed border-[#D7E4E8] bg-white p-8 text-center">
              <p className="text-zinc-500">No departments yet.</p>
            </Card>
          ) : (
            departments.map((department) => {
              const faculty = faculties.find(
                (item) => item.id === department.facultyId,
              );
              return (
                <Card
                  key={department.id}
                  className="border border-[#E7E9EC] bg-white p-4 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h4 className="text-lg font-semibold text-[#1B4D5C]">
                        {department.name}
                      </h4>
                      <p className="text-sm text-zinc-500">
                        {faculty?.name || "Unknown faculty"}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      onClick={() => handleDelete(department.id)}
                      className="text-red-500 hover:bg-red-50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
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
