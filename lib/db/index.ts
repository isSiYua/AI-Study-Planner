import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { ensureSchema } from "./schema";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "study-planner.db");

let db: Database.Database | undefined;

export function getDb() {
  if (!db) {
    fs.mkdirSync(dataDir, { recursive: true });
    db = new Database(dbPath);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    ensureSchema(db);
  }

  return db;
}
