import type Database from "better-sqlite3";

export function ensureSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      topic TEXT NOT NULL,
      goal TEXT NOT NULL,
      currentLevel TEXT NOT NULL,
      durationDays INTEGER NOT NULL,
      dailyAvailableHours REAL NOT NULL,
      startDate TEXT NOT NULL,
      preference TEXT,
      status TEXT NOT NULL,
      templateKey TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_days (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      day INTEGER NOT NULL,
      title TEXT NOT NULL,
      goal TEXT NOT NULL,
      estimatedMinutes INTEGER NOT NULL,
      resourcesJson TEXT NOT NULL,
      stepsJson TEXT NOT NULL,
      codeTasksJson TEXT NOT NULL,
      readingTasksJson TEXT NOT NULL,
      videoTasksJson TEXT NOT NULL,
      checklistJson TEXT NOT NULL,
      selfTestQuestionsJson TEXT NOT NULL,
      deliverablesJson TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL,
      actualTimeSpentMinutes INTEGER,
      difficultyRating INTEGER,
      completionRate INTEGER,
      adjustmentNote TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE,
      UNIQUE (projectId, day)
    );

    CREATE TABLE IF NOT EXISTS materials (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      fileName TEXT NOT NULL,
      fileType TEXT NOT NULL,
      storagePath TEXT NOT NULL,
      markdownPath TEXT,
      latexPath TEXT,
      parseStatus TEXT NOT NULL,
      summary TEXT,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (projectId) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_study_days_project_day ON study_days(projectId, day);
    CREATE INDEX IF NOT EXISTS idx_materials_project ON materials(projectId);
  `);

  const materialColumns = db.prepare("PRAGMA table_info(materials)").all() as Array<{ name: string }>;
  const hasColumn = (name: string) => materialColumns.some((column) => column.name === name);
  if (!hasColumn("markdownPath")) {
    db.exec("ALTER TABLE materials ADD COLUMN markdownPath TEXT");
  }
  if (!hasColumn("latexPath")) {
    db.exec("ALTER TABLE materials ADD COLUMN latexPath TEXT");
  }
}
