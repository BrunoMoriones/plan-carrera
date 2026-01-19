import { db } from "./appDb";
import type { Materia } from "../domain/models/subjects";

export async function listMaterias(): Promise<Materia[]> {
  return db.materias.toArray();
}

export async function upsertMateria(m: Materia): Promise<void> {
  await db.materias.put(m);
}

export async function deleteMateria(codigo: string): Promise<void> {
  await db.materias.delete(codigo);
}