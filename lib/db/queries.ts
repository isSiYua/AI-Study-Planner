import { randomUUID } from "crypto";
import { getDb } from "./index";
import type {
  ChecklistItem,
  DayStatus,
  DocumentMaterial,
  LearningProject,
  ProjectStatus,
  ProjectWithProgress,
  Resource,
  StudyDay
} from "@/lib/types";

type StudyDayRow = Omit<
  StudyDay,
  "resources" | "steps" | "codeTasks" | "readingTasks" | "videoTasks" | "checklist" | "selfTestQuestions" | "deliverables"
> & {
  resourcesJson: string;
  stepsJson: string;
  codeTasksJson: string;
  readingTasksJson: string;
  videoTasksJson: string;
  checklistJson: string;
  selfTestQuestionsJson: string;
  deliverablesJson: string;
};

type ProjectInput = Omit<LearningProject, "id" | "status" | "createdAt" | "updatedAt"> & {
  status?: ProjectStatus;
};

const parseJson = <T>(value: string, fallback: T): T => {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

function mapDay(row: StudyDayRow): StudyDay {
  return {
    id: row.id,
    projectId: row.projectId,
    day: row.day,
    title: row.title,
    goal: row.goal,
    estimatedMinutes: row.estimatedMinutes,
    resources: parseJson<Resource[]>(row.resourcesJson, []),
    steps: parseJson<string[]>(row.stepsJson, []),
    codeTasks: parseJson<string[]>(row.codeTasksJson, []),
    readingTasks: parseJson<string[]>(row.readingTasksJson, []),
    videoTasks: parseJson<string[]>(row.videoTasksJson, []),
    checklist: parseJson<ChecklistItem[]>(row.checklistJson, []),
    selfTestQuestions: parseJson<string[]>(row.selfTestQuestionsJson, []),
    deliverables: parseJson<string[]>(row.deliverablesJson, []),
    notes: row.notes,
    status: row.status,
    actualTimeSpentMinutes: row.actualTimeSpentMinutes ?? undefined,
    difficultyRating: row.difficultyRating ?? undefined,
    completionRate: row.completionRate ?? undefined,
    adjustmentNote: row.adjustmentNote ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export function createProject(input: ProjectInput) {
  const now = new Date().toISOString();
  const project: LearningProject = {
    ...input,
    id: randomUUID(),
    status: input.status ?? "active",
    createdAt: now,
    updatedAt: now
  };

  getDb()
    .prepare(
      `INSERT INTO projects (
        id, title, topic, goal, currentLevel, durationDays, dailyAvailableHours,
        startDate, preference, status, templateKey, createdAt, updatedAt
      ) VALUES (
        @id, @title, @topic, @goal, @currentLevel, @durationDays, @dailyAvailableHours,
        @startDate, @preference, @status, @templateKey, @createdAt, @updatedAt
      )`
    )
    .run(project);

  return project;
}

export function insertStudyDays(days: StudyDay[]) {
  const db = getDb();
  const statement = db.prepare(
    `INSERT INTO study_days (
      id, projectId, day, title, goal, estimatedMinutes, resourcesJson, stepsJson,
      codeTasksJson, readingTasksJson, videoTasksJson, checklistJson,
      selfTestQuestionsJson, deliverablesJson, notes, status, actualTimeSpentMinutes,
      difficultyRating, completionRate, adjustmentNote, createdAt, updatedAt
    ) VALUES (
      @id, @projectId, @day, @title, @goal, @estimatedMinutes, @resourcesJson, @stepsJson,
      @codeTasksJson, @readingTasksJson, @videoTasksJson, @checklistJson,
      @selfTestQuestionsJson, @deliverablesJson, @notes, @status, @actualTimeSpentMinutes,
      @difficultyRating, @completionRate, @adjustmentNote, @createdAt, @updatedAt
    )`
  );

  const transaction = db.transaction((items: StudyDay[]) => {
    for (const day of items) {
      statement.run({
        ...day,
        resourcesJson: JSON.stringify(day.resources),
        stepsJson: JSON.stringify(day.steps),
        codeTasksJson: JSON.stringify(day.codeTasks),
        readingTasksJson: JSON.stringify(day.readingTasks),
        videoTasksJson: JSON.stringify(day.videoTasks),
        checklistJson: JSON.stringify(day.checklist),
        selfTestQuestionsJson: JSON.stringify(day.selfTestQuestions),
        deliverablesJson: JSON.stringify(day.deliverables),
        actualTimeSpentMinutes: day.actualTimeSpentMinutes ?? null,
        difficultyRating: day.difficultyRating ?? null,
        completionRate: day.completionRate ?? null,
        adjustmentNote: day.adjustmentNote ?? null
      });
    }
  });

  transaction(days);
}

export function replaceStudyDays(projectId: string, days: StudyDay[]) {
  getDb().prepare("DELETE FROM study_days WHERE projectId = ?").run(projectId);
  insertStudyDays(days);
}

export function replaceStudyDaysFrom(projectId: string, startDay: number, days: StudyDay[]) {
  const db = getDb();
  db.transaction(() => {
    db.prepare("DELETE FROM study_days WHERE projectId = ? AND day >= ?").run(projectId, startDay);
    insertStudyDays(days);
  })();
}

export function listProjects(): ProjectWithProgress[] {
  const projects = getDb().prepare("SELECT * FROM projects ORDER BY createdAt DESC").all() as LearningProject[];
  return projects.map((project) => {
    const days = listStudyDays(project.id);
    const completedDays = days.filter((day) => day.status === "completed").length;
    const firstOpen = days.find((day) => day.status !== "completed");

    return {
      ...project,
      totalDays: days.length,
      completedDays,
      currentDay: firstOpen?.day ?? days.length,
      progressPercent: days.length ? Math.round((completedDays / days.length) * 100) : 0
    };
  });
}

export function getProject(projectId: string) {
  return getDb().prepare("SELECT * FROM projects WHERE id = ?").get(projectId) as LearningProject | undefined;
}

export function listStudyDays(projectId: string) {
  const rows = getDb()
    .prepare("SELECT * FROM study_days WHERE projectId = ? ORDER BY day ASC")
    .all(projectId) as StudyDayRow[];
  return rows.map(mapDay);
}

export function getStudyDay(projectId: string, dayNumber: number) {
  const row = getDb()
    .prepare("SELECT * FROM study_days WHERE projectId = ? AND day = ?")
    .get(projectId, dayNumber) as StudyDayRow | undefined;
  return row ? mapDay(row) : undefined;
}

export function updateProjectStatus(projectId: string, status: ProjectStatus) {
  getDb()
    .prepare("UPDATE projects SET status = ?, updatedAt = ? WHERE id = ?")
    .run(status, new Date().toISOString(), projectId);
}

export function deleteProject(projectId: string) {
  const db = getDb();
  return db.transaction(() => {
    db.prepare("DELETE FROM materials WHERE projectId = ?").run(projectId);
    db.prepare("DELETE FROM study_days WHERE projectId = ?").run(projectId);
    return db.prepare("DELETE FROM projects WHERE id = ?").run(projectId).changes;
  })();
}

export function updateStudyDay(projectId: string, dayNumber: number, updates: Partial<StudyDay>) {
  const current = getStudyDay(projectId, dayNumber);
  if (!current) return undefined;

  const next: StudyDay = {
    ...current,
    ...updates,
    updatedAt: new Date().toISOString()
  };

  getDb()
    .prepare(
      `UPDATE study_days SET
        title = @title,
        goal = @goal,
        estimatedMinutes = @estimatedMinutes,
        resourcesJson = @resourcesJson,
        stepsJson = @stepsJson,
        codeTasksJson = @codeTasksJson,
        readingTasksJson = @readingTasksJson,
        videoTasksJson = @videoTasksJson,
        checklistJson = @checklistJson,
        selfTestQuestionsJson = @selfTestQuestionsJson,
        deliverablesJson = @deliverablesJson,
        notes = @notes,
        status = @status,
        actualTimeSpentMinutes = @actualTimeSpentMinutes,
        difficultyRating = @difficultyRating,
        completionRate = @completionRate,
        adjustmentNote = @adjustmentNote,
        updatedAt = @updatedAt
      WHERE projectId = @projectId AND day = @day`
    )
    .run({
      ...next,
      resourcesJson: JSON.stringify(next.resources),
      stepsJson: JSON.stringify(next.steps),
      codeTasksJson: JSON.stringify(next.codeTasks),
      readingTasksJson: JSON.stringify(next.readingTasks),
      videoTasksJson: JSON.stringify(next.videoTasks),
      checklistJson: JSON.stringify(next.checklist),
      selfTestQuestionsJson: JSON.stringify(next.selfTestQuestions),
      deliverablesJson: JSON.stringify(next.deliverables)
    });

  return next;
}

export function addMaterial(input: Omit<DocumentMaterial, "id" | "createdAt">) {
  const material: DocumentMaterial = {
    ...input,
    id: randomUUID(),
    createdAt: new Date().toISOString()
  };

  getDb()
    .prepare(
      `INSERT INTO materials (id, projectId, fileName, fileType, storagePath, markdownPath, latexPath, parseStatus, summary, createdAt)
       VALUES (@id, @projectId, @fileName, @fileType, @storagePath, @markdownPath, @latexPath, @parseStatus, @summary, @createdAt)`
    )
    .run({
      ...material,
      markdownPath: material.markdownPath ?? null,
      latexPath: material.latexPath ?? null
    });

  return material;
}

export function getMaterial(materialId: string) {
  return getDb().prepare("SELECT * FROM materials WHERE id = ?").get(materialId) as DocumentMaterial | undefined;
}

export function deleteMaterial(materialId: string) {
  const material = getMaterial(materialId);
  if (!material) return undefined;

  getDb().prepare("DELETE FROM materials WHERE id = ?").run(materialId);
  return material;
}

export function updateMaterialTranscription(
  materialId: string,
  updates: Pick<DocumentMaterial, "parseStatus"> & Partial<Pick<DocumentMaterial, "markdownPath" | "latexPath" | "summary">>
) {
  getDb()
    .prepare(
      `UPDATE materials SET
        markdownPath = @markdownPath,
        latexPath = @latexPath,
        parseStatus = @parseStatus,
        summary = @summary
      WHERE id = @id`
    )
    .run({
      id: materialId,
      markdownPath: updates.markdownPath ?? null,
      latexPath: updates.latexPath ?? null,
      parseStatus: updates.parseStatus,
      summary: updates.summary ?? null
    });

  return getMaterial(materialId);
}

export function listMaterials(projectId: string) {
  return getDb()
    .prepare("SELECT * FROM materials WHERE projectId = ? ORDER BY createdAt DESC")
    .all(projectId) as DocumentMaterial[];
}

export function makeChecklist(items: string[]): ChecklistItem[] {
  return items.map((text) => ({ id: randomUUID(), text, completed: false }));
}
