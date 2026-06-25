import type { LearningProject, StudyDay, StudyPlan } from "@/lib/types";

export type GenerateStudyPlanInput = {
  topic: string;
  goal: string;
  currentLevel: string;
  durationDays: number;
  dailyAvailableHours: number;
  preference?: string;
  materialsSummary?: string;
  preferredLanguage?: "zh" | "en";
};

export type DocumentSummary = {
  summary: string;
  keywords: string[];
};

export type SummarizeDocumentInput = {
  fileName: string;
  text: string;
};

export type AdjustPlanInput = {
  project?: LearningProject;
  completedDay: StudyDay;
  nextDay?: StudyDay;
  userReflection?: string;
  preferredLanguage?: "zh" | "en";
};

export type AdjustedPlan = {
  nextDay?: StudyDay;
  suggestion: string;
};

export type GenerateDailyTasksInput = GenerateStudyPlanInput & {
  day: number;
  previousProgress?: string;
};

export interface AIProvider {
  generateStudyPlan(input: GenerateStudyPlanInput): Promise<StudyPlan>;
  summarizeDocument(input: SummarizeDocumentInput): Promise<DocumentSummary>;
  adjustPlan(input: AdjustPlanInput): Promise<AdjustedPlan>;
  generateDailyTasks(input: GenerateDailyTasksInput): Promise<StudyDay>;
}
