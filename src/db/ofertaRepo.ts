import { db, type Section, type TimeBlock, type Weekday } from "./appDb";

export async function listSections(termId: string): Promise<Section[]> {
  return db.sections.where("termId").equals(termId).toArray();
}

export async function listSectionsByMateria(termId: string, materiaCodigo: string): Promise<Section[]> {
  return db.sections.where({ termId, materiaCodigo }).toArray();
}

export async function listBlocksBySection(sectionId: string): Promise<TimeBlock[]> {
  const blocks = await db.blocks.where("sectionId").equals(sectionId).toArray();
  return blocks.sort((a, b) => a.day.localeCompare(b.day) || a.startMin - b.startMin);
}

export async function createSection(termId: string, materiaCodigo: string, label: string): Promise<Section> {
  const now = Date.now();
  const id = `${termId}|${materiaCodigo}|${label.trim()}`;

  const section: Section = {
    id,
    termId,
    materiaCodigo,
    label: label.trim(),
    createdAt: now,
    updatedAt: now,
  };

  await db.sections.put(section);
  return section;
}

export async function deleteSection(sectionId: string): Promise<void> {
  await db.blocks.where("sectionId").equals(sectionId).delete();
  await db.sections.delete(sectionId);
}

export async function addBlock(
  sectionId: string,
  day: Weekday,
  startMin: number,
  endMin: number
): Promise<TimeBlock> {
  const id = `${sectionId}|${day}|${startMin}-${endMin}`;
  const block: TimeBlock = { id, sectionId, day, startMin, endMin };
  await db.blocks.put(block);
  return block;
}

export async function deleteBlock(blockId: string): Promise<void> {
  await db.blocks.delete(blockId);
}