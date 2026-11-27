import { requestAuthenticatedApi } from "./account";

export interface CourseCopyProgress {
  departmentId: string;
  departmentName: string;
  status: "copying" | "complete" | "skipped";
  reason?: "already_exists";
  courseId?: string;
  copiedQuestionCount: number;
  totalQuestionCount?: number;
}

export interface QuestionSyncResultItem {
  targetQuestionId: string;
  status?: "applied" | "value_changed" | "not_in_copy_group";
  courseId?: string;
  departmentId?: string;
  differingFields?: string[];
}

export interface QuestionSyncResult {
  applied: QuestionSyncResultItem[];
  skipped: QuestionSyncResultItem[];
}

export function copyCourseBatch(
  courseId: string,
  targetDepartmentIds: string[],
): Promise<{ results: CourseCopyProgress[] }> {
  return requestAuthenticatedApi<{ results: CourseCopyProgress[] }>(
    `/api/admin/courses/${encodeURIComponent(courseId)}/copy`,
    {
      method: "POST",
      body: JSON.stringify({ targetDepartmentIds }),
    },
  );
}

export function syncQuestionChanges(
  questionId: string,
  payload: {
    changedFields: Record<string, string | number | string[]>;
    previousValues: Record<string, string | number | string[]>;
    targetQuestionIds: string[];
    overwriteTargetQuestionIds?: string[];
  },
): Promise<QuestionSyncResult> {
  return requestAuthenticatedApi<QuestionSyncResult>(
    `/api/admin/questions/${encodeURIComponent(questionId)}/sync`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
}
