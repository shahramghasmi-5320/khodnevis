import { openDB } from "idb";
import type { SavedProject } from "@/types/subtitle";

const DB_NAME = "khodnevis-db";
const PROJECT_STORE = "projects";

async function getDb() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(PROJECT_STORE)) {
        db.createObjectStore(PROJECT_STORE, { keyPath: "id" });
      }
    },
  });
}

export async function saveProject(project: SavedProject) {
  const db = await getDb();
  await db.put(PROJECT_STORE, project);
}

export async function listProjects() {
  const db = await getDb();
  const projects = await db.getAll(PROJECT_STORE);
  return projects.sort((a, b) => b.updatedAt - a.updatedAt) as SavedProject[];
}

export async function deleteProject(id: string) {
  const db = await getDb();
  await db.delete(PROJECT_STORE, id);
}
