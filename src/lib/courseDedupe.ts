type CourseForDedupe = {
  code?: unknown;
  title?: unknown;
  department: string;
  createdAt?: unknown;
};

type TimestampLike = {
  toMillis?: () => number;
  seconds?: number;
  nanoseconds?: number;
};

function getCreatedAtMillis(value: unknown): number | undefined {
  if (value instanceof Date) {
    const millis = value.getTime();
    return Number.isFinite(millis) ? millis : undefined;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value === "string" && value.trim()) {
    const millis = Date.parse(value);
    return Number.isFinite(millis) ? millis : undefined;
  }

  if (typeof value !== "object" || value === null) return undefined;

  const timestamp = value as TimestampLike;
  if (typeof timestamp.toMillis === "function") {
    const millis = timestamp.toMillis();
    return Number.isFinite(millis) ? millis : undefined;
  }

  if (typeof timestamp.seconds === "number") {
    const millis =
      timestamp.seconds * 1000 +
      (typeof timestamp.nanoseconds === "number"
        ? timestamp.nanoseconds / 1_000_000
        : 0);
    return Number.isFinite(millis) ? millis : undefined;
  }

  return undefined;
}

export function getMainCourses<T extends CourseForDedupe>(
  courses: readonly T[],
): T[] {
  const mainByDepartment = new Map<
    string,
    Map<string, { course: T; index: number; createdAt?: number }>
  >();

  courses.forEach((course, index) => {
    const code = typeof course.code === "string" ? course.code.trim() : "";
    const title =
      typeof course.title === "string"
        ? course.title.trim().toLowerCase()
        : "";
    const identity = code
      ? `code:${code}`
      : title
        ? `title:${title}`
        : `blank-title:${index}`;
    const departmentCourses =
      mainByDepartment.get(course.department) ??
      new Map<string, { course: T; index: number; createdAt?: number }>();
    const current = departmentCourses.get(identity);
    const createdAt = getCreatedAtMillis(course.createdAt);

    if (
      !current ||
      (createdAt !== undefined &&
        (current.createdAt === undefined || createdAt < current.createdAt))
    ) {
      departmentCourses.set(identity, { course, index, createdAt });
    }

    mainByDepartment.set(course.department, departmentCourses);
  });

  return Array.from(mainByDepartment.values())
    .flatMap((departmentCourses) => Array.from(departmentCourses.values()))
    .sort((a, b) => a.index - b.index)
    .map(({ course }) => course);
}
