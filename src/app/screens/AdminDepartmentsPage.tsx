import React, { useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Building2,
  Check,
  Plus,
  Trash2,
  X,
} from "lucide-react";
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
import {
  showAppSuccess,
  showCatalogAlert,
  showError,
} from "../components/AppAlert";

export function AdminDepartmentsPage() {
  const {
    faculties,
    departments,
    addDepartment,
    updateDepartment,
    reorderDepartments,
    getDepartmentDeleteImpact,
    getDepartmentMoveImpact,
    deleteDepartment,
  } = useApp();
  const [name, setName] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [isAdding, setIsAdding] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [moveFacultyIds, setMoveFacultyIds] = useState<Record<string, string>>(
    {},
  );
  const isBusy = isAdding || Boolean(savingId);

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

  const handleRename = async (id: string) => {
    if (!editName.trim()) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setSavingId(id);
    try {
      await updateDepartment(id, { name: editName });
      showAppSuccess("Department renamed", "The department name was updated.");
      setEditingId(null);
      setEditName("");
    } catch (error) {
      showError(error, "Rename department", "DB_SAVE_FAILED");
    } finally {
      setSavingId(null);
    }
  };

  const handleMove = async (departmentId: string, departmentName: string) => {
    const destinationFacultyId = moveFacultyIds[departmentId];
    if (!destinationFacultyId) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    const destination = faculties.find(
      (faculty) => faculty.id === destinationFacultyId,
    );
    if (!destination) {
      showCatalogAlert("VALIDATION_REQUIRED");
      return;
    }
    setSavingId(departmentId);
    try {
      const impact = await getDepartmentMoveImpact(
        departmentId,
        destinationFacultyId,
      );
      const confirmed = window.confirm(
        `Move "${departmentName}" to ${destination.name}? ${impact.affectedStudents} student(s) have this department selected under its current locked faculty and will no longer see it in their Library. Courses remain attached.`,
      );
      if (!confirmed) return;

      await updateDepartment(departmentId, {
        facultyId: destinationFacultyId,
      });
      setMoveFacultyIds((prev) => ({
        ...prev,
        [departmentId]: "",
      }));
      showAppSuccess(
        "Department moved",
        `Courses remain attached. ${impact.affectedStudents} affected student(s) will no longer see it under their locked faculty.`,
      );
    } catch (error) {
      showError(error, "Move department", "DB_SAVE_FAILED", () =>
        handleMove(departmentId, departmentName),
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleReorder = async (id: string, direction: -1 | 1) => {
    const index = departments.findIndex((department) => department.id === id);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= departments.length) return;
    const ordered = [...departments];
    [ordered[index], ordered[nextIndex]] = [ordered[nextIndex], ordered[index]];
    setSavingId(id);
    try {
      await reorderDepartments(ordered.map((department) => department.id));
      showAppSuccess("Order updated", "Department order was saved.");
    } catch (error) {
      showError(error, "Reorder departments", "DB_SAVE_FAILED");
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: string, departmentName: string) => {
    setSavingId(id);
    try {
      const impact = await getDepartmentDeleteImpact(id);
      const details =
        `This will remove ${impact.departments} department, ` +
        `${impact.courses} courses, and ${impact.questions} questions.`;
      if (!window.confirm(`Delete "${departmentName}"? ${details}`)) return;
      const confirmation = window.prompt(
        `Type ${departmentName} to confirm deletion.`,
      );
      if (confirmation?.trim() !== departmentName) return;

      await deleteDepartment(id);
      showAppSuccess("Department deleted", details);
    } catch (error) {
      showError(error, "Delete department", "DB_SAVE_FAILED", () =>
        handleDelete(id, departmentName),
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <AdminPageShell
      title="Departments"
      subtitle="Manage departments in your faculties"
    >
      <div className="space-y-6">
        <Card className="border border-[#E7E9EC] bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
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
                onChange={(event) => setName(event.target.value)}
                placeholder="Enter department name..."
                className="h-11 border-[#D7E4E8] bg-white"
              />
              <Button
                onClick={handleAdd}
                disabled={
                  isAdding ||
                  isBusy ||
                  !name.trim() ||
                  !facultyId
                }
                className="bg-[#3ecf62] hover:bg-[#2bbd52]"
              >
                <Plus className="h-4 w-4" />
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
            departments.map((department, index) => {
              const faculty = faculties.find(
                (item) => item.id === department.facultyId,
              );
              return (
                <Card
                  key={department.id}
                  className="border border-[#E7E9EC] bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      {editingId === department.id ? (
                        <div className="flex gap-2">
                          <Input
                            autoFocus
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            aria-label="New department name"
                            className="h-11 border-[#D7E4E8] bg-white"
                          />
                          <Button
                            onClick={() => handleRename(department.id)}
                            disabled={isBusy || !editName.trim()}
                            aria-label="Save department name"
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
                            {department.name}
                          </h4>
                          <p className="text-sm text-zinc-500">
                            {faculty?.name || "Unknown faculty"}
                          </p>
                        </>
                      )}
                    </div>
                    <div className="flex flex-col gap-2 sm:items-end">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="outline"
                          onClick={() => handleReorder(department.id, -1)}
                          disabled={isBusy || index === 0}
                          aria-label={`Move ${department.name} up`}
                        >
                          <ArrowUp className="h-4 w-4" />
                          Up
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => handleReorder(department.id, 1)}
                          disabled={
                            isBusy || index === departments.length - 1
                          }
                          aria-label={`Move ${department.name} down`}
                        >
                          <ArrowDown className="h-4 w-4" />
                          Down
                        </Button>
                        {editingId !== department.id && (
                          <Button
                            variant="outline"
                            onClick={() => {
                              setEditingId(department.id);
                              setEditName(department.name);
                            }}
                            disabled={isBusy}
                          >
                            Rename
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          onClick={() =>
                            handleDelete(department.id, department.name)
                          }
                          disabled={isBusy}
                          className="text-red-500 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                          Delete
                        </Button>
                      </div>
                      <div className="flex w-full gap-2 sm:w-auto">
                        <Select
                          value={
                            moveFacultyIds[department.id] ||
                            department.facultyId
                          }
                          onValueChange={(value) =>
                            setMoveFacultyIds((prev) => ({
                              ...prev,
                              [department.id]: value,
                            }))
                          }
                        >
                          <SelectTrigger
                            aria-label={`Move ${department.name} to faculty`}
                            className="h-10 min-w-0 flex-1 border-[#D7E4E8] bg-white text-[#1B4D5C] sm:w-48"
                          >
                            <SelectValue placeholder="Move to faculty" />
                          </SelectTrigger>
                          <SelectContent>
                            {faculties.map((item) => (
                              <SelectItem key={item.id} value={item.id}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          onClick={() =>
                            handleMove(department.id, department.name)
                          }
                          disabled={
                            isBusy ||
                            !moveFacultyIds[department.id] ||
                            moveFacultyIds[department.id] ===
                              department.facultyId
                          }
                        >
                          Move
                        </Button>
                      </div>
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
