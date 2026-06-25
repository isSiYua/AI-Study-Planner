export type ProjectStatus = "active" | "paused" | "completed";
export type DayStatus = "not_started" | "in_progress" | "completed" | "skipped";
export type ResourceType = "webpage" | "video" | "github" | "pdf" | "ppt" | "code" | "paper";
export type ParseStatus = "uploaded" | "transcribing" | "parsed" | "failed";

export type Resource = {
  id: string;
  type: ResourceType;
  title: string;
  url?: string;
  instruction: string;
  estimatedMinutes: number;
};

export type ChecklistItem = {
  id: string;
  text: string;
  completed: boolean;
};

export type LearningProject = {
  id: string;
  title: string;
  topic: string;
  goal: string;
  currentLevel: string;
  durationDays: number;
  dailyAvailableHours: number;
  startDate: string;
  preference?: string;
  status: ProjectStatus;
  templateKey?: string;
  createdAt: string;
  updatedAt: string;
};

export type StudyDay = {
  id: string;
  projectId: string;
  day: number;
  title: string;
  goal: string;
  estimatedMinutes: number;
  resources: Resource[];
  steps: string[];
  codeTasks: string[];
  readingTasks: string[];
  videoTasks: string[];
  checklist: ChecklistItem[];
  selfTestQuestions: string[];
  deliverables: string[];
  notes: string;
  status: DayStatus;
  actualTimeSpentMinutes?: number;
  difficultyRating?: number;
  completionRate?: number;
  adjustmentNote?: string;
  createdAt: string;
  updatedAt: string;
};

export type DocumentMaterial = {
  id: string;
  projectId: string;
  fileName: string;
  fileType: "pdf" | "pptx" | "docx" | "txt" | "md";
  storagePath: string;
  markdownPath?: string;
  latexPath?: string;
  parseStatus: ParseStatus;
  summary?: string;
  createdAt: string;
};

export type ProjectWithProgress = LearningProject & {
  totalDays: number;
  completedDays: number;
  currentDay: number;
  progressPercent: number;
};

export type StudyPlan = {
  project: LearningProject;
  days: StudyDay[];
};
