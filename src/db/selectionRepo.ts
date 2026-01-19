import { db } from "./appDb";

export type TermSelection = {
  termId: string; // "2026-1"
  createdAt: number;
  k: number;
  includeOptativas: boolean;
  // materiaCodigo -> sectionId
  chosen: Record<string, string>;
};

export async function saveSelection(sel: TermSelection) {
  await db.termSelection.put(sel);
}

export async function loadSelection(termId: string): Promise<TermSelection | undefined> {
  return db.termSelection.get(termId);
}

export async function clearSelection(termId: string) {
  await db.termSelection.delete(termId);
}