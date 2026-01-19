import { db, type MateriaEstado, type SubjectStatus } from "./appDb";

export async function getAllEstados(): Promise<MateriaEstado[]> {
  return db.estados.toArray();
}

export async function getEstado(codigo: string): Promise<MateriaEstado | undefined> {
  return db.estados.get(codigo);
}

export async function setEstado(codigo: string, estado: SubjectStatus): Promise<void> {
  await db.estados.put({
    codigo,
    estado,
    updatedAt: Date.now(),
  });
}

export async function deleteEstado(codigo: string): Promise<void> {
  await db.estados.delete(codigo);
}